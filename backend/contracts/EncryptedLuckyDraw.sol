// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import { FHE, euint32, eaddress, externalEuint32, ebool } from "@fhevm/solidity/lib/FHE.sol";
import { EthereumConfig } from "@fhevm/solidity/config/ZamaConfig.sol";

/// @title Encrypted Lucky Draw (FHEVM)
/// @notice Users submit encrypted numbers; the contract draws a random encrypted number
///         and homomorphically finds the closest entry. All sensitive values stay encrypted.
/// @dev Pattern and ACL granting follow Zama's official template style:
///      - Use FHE.fromExternal(...) with zk-proof for inputs
///      - Grant ACL using FHE.allowThis(...) and FHE.allow(..., msg.sender)
///      - Updated to use latest FHEVM version for improved performance
contract EncryptedLuckyDraw is EthereumConfig {
	// --- Round state ---
	address public owner;
	bool public isOpen = true;

	// Participants
	address[] private _participants;
	mapping(address => bool) private _hasEntered;

	// Encrypted user entries (index-aligned with _participants)
	euint32[] private _entries;

	// Encrypted results
	euint32 private _randomValue; // in [0, 999]
	euint32 private _winnerIndexEnc;
	eaddress private _winnerAddressEnc;
	euint32 private _winnerDistanceEnc;
	bool public hasWinner;

	event Entered(address indexed user);
	event RoundClosed(uint256 participantsCount);
	event WinnerFinalized();
	event RoundReset();

	modifier onlyOwner() {
		require(msg.sender == owner, "Only owner");
		_;
	}

	modifier roundOpen() {
		require(isOpen, "Round closed");
		_;
	}

	constructor() {
		owner = msg.sender;
	}

	/// @notice User enters the round by submitting an encrypted number
	/// @param inputEuint32 The encrypted number handle
	/// @param inputProof The proof associated with the encrypted input
	function enter(externalEuint32 inputEuint32, bytes calldata inputProof) external roundOpen {
		require(!_hasEntered[msg.sender], "Already entered");

		euint32 encryptedValue = FHE.fromExternal(inputEuint32, inputProof);
		// Optional range notion: 0..999 is enforced only by convention (no plaintext require)
		_entries.push(encryptedValue);
		_participants.push(msg.sender);
		_hasEntered[msg.sender] = true;

		// Grant ACL like the official template: current value is decryptable by contract and sender
		FHE.allowThis(encryptedValue);
		FHE.allow(encryptedValue, msg.sender);

		emit Entered(msg.sender);
	}

	/// @notice Closes the round and computes the encrypted winner
	/// @dev Uses homomorphic operations only; final results are encrypted.
	function closeAndPickWinner() external onlyOwner roundOpen {
		isOpen = false;
		emit RoundClosed(_participants.length);

		if (_participants.length == 0) {
			// No winner for empty round
			hasWinner = false;
			_randomValue = FHE.asEuint32(0);
			_winnerIndexEnc = FHE.asEuint32(0);
			_winnerAddressEnc = FHE.asEaddress(address(0));
			_winnerDistanceEnc = FHE.asEuint32(0);

			// Allow contract and caller to access result placeholders
			FHE.allowThis(_randomValue);
			FHE.allowThis(_winnerIndexEnc);
			FHE.allowThis(_winnerAddressEnc);
			FHE.allowThis(_winnerDistanceEnc);
			FHE.allow(_randomValue, msg.sender);
			FHE.allow(_winnerIndexEnc, msg.sender);
			FHE.allow(_winnerAddressEnc, msg.sender);
			FHE.allow(_winnerDistanceEnc, msg.sender);
			return;
		}

		// Random target r in [0, 999]
		euint32 r = FHE.rem(FHE.randEuint32(), 1000);

		// Initialize best distance with max uint32
		euint32 bestDistance = FHE.asEuint32(type(uint32).max);
		euint32 bestIndexEnc = FHE.asEuint32(0);
		eaddress bestAddrEnc = FHE.asEaddress(address(0));

		// Iterate all entries and keep the one with minimum |v - r|
		for (uint256 i = 0; i < _entries.length; i++) {
			euint32 v = _entries[i];

			// distance = (v >= r) ? v - r : r - v
			ebool ge = FHE.ge(v, r);
			euint32 d1 = FHE.sub(v, r);
			euint32 d2 = FHE.sub(r, v);
			euint32 distance = FHE.select(ge, d1, d2);

			// If distance < bestDistance, update best set using encrypted selection
			ebool smaller = FHE.lt(distance, bestDistance);
			bestDistance = FHE.select(smaller, distance, bestDistance);
			bestIndexEnc = FHE.select(smaller, FHE.asEuint32(uint32(i)), bestIndexEnc);
			bestAddrEnc = FHE.select(smaller, FHE.asEaddress(_participants[i]), bestAddrEnc);
		}

		// Save results
		_randomValue = r;
		_winnerIndexEnc = bestIndexEnc;
		_winnerAddressEnc = bestAddrEnc;
		_winnerDistanceEnc = bestDistance;
		hasWinner = true;

		// Grant ACL for the stored encrypted outputs: allow contract and the caller
		FHE.allowThis(_randomValue);
		FHE.allowThis(_winnerIndexEnc);
		FHE.allowThis(_winnerAddressEnc);
		FHE.allowThis(_winnerDistanceEnc);

		FHE.allow(_randomValue, msg.sender);
		FHE.allow(_winnerIndexEnc, msg.sender);
		FHE.allow(_winnerAddressEnc, msg.sender);
		FHE.allow(_winnerDistanceEnc, msg.sender);

		emit WinnerFinalized();
	}

	/// @notice Let any caller gain decryption permission for final results
	/// @dev As the contract has permission (allowThis), it can grant ACL to others later.
	function grantResultAccessToCaller() external {
		if (!hasWinner) {
			// Still grant on placeholder values to be consistent
			FHE.allow(_randomValue, msg.sender);
			FHE.allow(_winnerIndexEnc, msg.sender);
			FHE.allow(_winnerAddressEnc, msg.sender);
			FHE.allow(_winnerDistanceEnc, msg.sender);
			return;
		}
		FHE.allow(_randomValue, msg.sender);
		FHE.allow(_winnerIndexEnc, msg.sender);
		FHE.allow(_winnerAddressEnc, msg.sender);
		FHE.allow(_winnerDistanceEnc, msg.sender);
	}

	/// @notice Reset the round to accept new entries
	function resetRound() external onlyOwner {
		// Clear _hasEntered for all participants before deleting the array
		for (uint256 i = 0; i < _participants.length; i++) {
			_hasEntered[_participants[i]] = false;
		}
		
		delete _participants;
		delete _entries;
		isOpen = true;
		hasWinner = false;

		_randomValue = FHE.asEuint32(0);
		_winnerIndexEnc = FHE.asEuint32(0);
		_winnerAddressEnc = FHE.asEaddress(address(0));
		_winnerDistanceEnc = FHE.asEuint32(0);

		// ACL for placeholders
		FHE.allowThis(_randomValue);
		FHE.allowThis(_winnerIndexEnc);
		FHE.allowThis(_winnerAddressEnc);
		FHE.allowThis(_winnerDistanceEnc);

		emit RoundReset();
	}

	// --------- Views (return encrypted values) ----------

	function getParticipantsCount() external view returns (uint256) {
		return _participants.length;
	}

	function getParticipant(uint256 index) external view returns (address) {
		require(index < _participants.length, "Index out of bounds");
		return _participants[index];
	}

	/// @notice Returns the encrypted random draw value
	function getEncryptedRandom() external view returns (euint32) {
		return _randomValue;
	}

	/// @notice Returns the encrypted winner index
	function getEncryptedWinnerIndex() external view returns (euint32) {
		return _winnerIndexEnc;
	}

	/// @notice Returns the encrypted winner address
	function getEncryptedWinnerAddress() external view returns (eaddress) {
		return _winnerAddressEnc;
	}

	/// @notice Returns the encrypted winner distance |guess - random|
	function getEncryptedWinnerDistance() external view returns (euint32) {
		return _winnerDistanceEnc;
	}
}


