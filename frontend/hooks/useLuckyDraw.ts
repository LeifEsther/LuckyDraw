import { useCallback, useMemo, useRef, useState } from "react";
import { ethers } from "ethers";
import { EncryptedLuckyDrawABI } from "../abi/EncryptedLuckyDrawABI";
import { EncryptedLuckyDrawAddresses } from "../abi/EncryptedLuckyDrawAddresses";
import type { FhevmInstance } from "../fhevm/fhevmTypes";
import { FhevmDecryptionSignature } from "../fhevm/FhevmDecryptionSignature";
import type { GenericStringStorage } from "../fhevm/GenericStringStorage";

export type LuckyDrawInfo = {
	address?: `0x${string}`;
	chainId?: number;
	chainName?: string;
	abi: readonly any[];
};

// Get contract info based on chain ID
function getLuckyDrawByChainId(chainId: number | undefined): LuckyDrawInfo {
	if (!chainId) {
		return { abi: EncryptedLuckyDrawABI.abi };
	}
	const entry = (EncryptedLuckyDrawAddresses as any)[String(chainId)];
	if (!entry || typeof entry !== "object" || entry === null || !("address" in entry)) {
		return { abi: EncryptedLuckyDrawABI.abi, chainId };
	}
	return {
		address: entry.address as `0x${string}`,
		chainId: entry.chainId ?? chainId,
		chainName: entry.chainName,
		abi: EncryptedLuckyDrawABI.abi
	};
}

export function useLuckyDraw(parameters: {
	instance: FhevmInstance | undefined;
	fhevmDecryptionSignatureStorage: GenericStringStorage;
	eip1193Provider: any;
	chainId: number | undefined;
	ethersSigner: ethers.Signer | undefined;
	ethersReadonlyProvider: ethers.Provider | undefined;
}) {
	const {
		instance,
		fhevmDecryptionSignatureStorage,
		eip1193Provider,
		chainId,
		ethersSigner,
		ethersReadonlyProvider
	} = parameters;

	const [message, setMessage] = useState<string | undefined>(undefined);

	const luckyDraw = useMemo(() => getLuckyDrawByChainId(chainId), [chainId]);
	const luckyDrawRef = useRef(luckyDraw);
	luckyDrawRef.current = luckyDraw;

	// Encrypted handles
	const [randHandle, setRandHandle] = useState<string | undefined>(undefined);
	const [winnerIdxHandle, setWinnerIdxHandle] = useState<string | undefined>(undefined);
	const [winnerAddrHandle, setWinnerAddrHandle] = useState<string | undefined>(undefined);
	const [winnerDistHandle, setWinnerDistHandle] = useState<string | undefined>(undefined);

	// Decrypted results
	const [randClear, setRandClear] = useState<bigint | undefined>(undefined);
	const [winnerIdxClear, setWinnerIdxClear] = useState<bigint | undefined>(undefined);
	const [winnerAddrClear, setWinnerAddrClear] = useState<string | undefined>(undefined);
	const [winnerDistClear, setWinnerDistClear] = useState<bigint | undefined>(undefined);

	// Participants
	const [participants, setParticipants] = useState<string[]>([]);
	const [participantsCount, setParticipantsCount] = useState<number | undefined>(undefined);

	// Round state
	const [isOpen, setIsOpen] = useState<boolean | undefined>(undefined);

	const requireDeps = useCallback(() => {
		return !!(
			luckyDraw.address &&
			instance &&
			ethersSigner &&
			ethersReadonlyProvider &&
			eip1193Provider
		);
	}, [luckyDraw.address, instance, ethersSigner, ethersReadonlyProvider, eip1193Provider]);

	const enter = useCallback(
		async (value: number) => {
			if (!requireDeps()) return;
			if (!luckyDraw.address || !instance || !ethersSigner) return;
			if (value < 0 || value > 999) {
				setMessage("Please enter a number between 0 and 999.");
				return;
			}
			setMessage("Encrypting your number and preparing submission...");
			try {
				const userAddr = await ethersSigner.getAddress();
				const input = instance.createEncryptedInput(luckyDraw.address, userAddr);
				input.add32(BigInt(value));
				const enc = await input.encrypt();

				const contract = new ethers.Contract(luckyDraw.address, luckyDraw.abi, ethersSigner);
				const tx = await contract.enter(enc.handles[0], enc.inputProof);
				setMessage(`Transaction submitted. Waiting for confirmation...`);
				await tx.wait();
				setMessage("Success! Your entry has been submitted to the lottery.");
			} catch (e: any) {
				const errorMsg = e?.message ?? String(e);
				setMessage(`Failed to submit entry. ${errorMsg}`);
			}
		},
		[requireDeps, luckyDraw.address, luckyDraw.abi, instance, ethersSigner]
	);

	const fetchIsOpen = useCallback(async () => {
		if (!luckyDraw.address || !ethersReadonlyProvider) return;
		try {
			const contract = new ethers.Contract(luckyDraw.address, luckyDraw.abi, ethersReadonlyProvider);
			const open = await contract.isOpen();
			setIsOpen(open);
		} catch (e: any) {
			setIsOpen(undefined);
		}
	}, [luckyDraw.address, luckyDraw.abi, ethersReadonlyProvider]);

	const closeAndPickWinner = useCallback(async () => {
		if (!luckyDraw.address || !ethersSigner) return;
		try {
			setMessage("Closing the lottery round and selecting the winner...");
			const contract = new ethers.Contract(luckyDraw.address, luckyDraw.abi, ethersSigner);
			const tx = await contract.closeAndPickWinner();
			setMessage(`Transaction submitted. Processing winner selection...`);
			await tx.wait();
			setMessage("Winner has been selected! Please refresh encrypted data to view the results.");
			// Refresh isOpen status
			await fetchIsOpen();
		} catch (e: any) {
			const errorMsg = e?.message ?? String(e);
			setMessage(`Failed to close round and select winner. ${errorMsg}`);
		}
	}, [luckyDraw.address, luckyDraw.abi, ethersSigner, fetchIsOpen]);

	const grantMeAccess = useCallback(async () => {
		if (!luckyDraw.address || !ethersSigner) return;
		try {
			setMessage("Granting access to view decrypted results...");
			const contract = new ethers.Contract(luckyDraw.address, luckyDraw.abi, ethersSigner);
			const tx = await contract.grantResultAccessToCaller();
			setMessage(`Transaction submitted. Processing access grant...`);
			await tx.wait();
			setMessage("Access granted successfully! You can now decrypt the results.");
		} catch (e: any) {
			const errorMsg = e?.message ?? String(e);
			setMessage(`Failed to grant access. ${errorMsg}`);
		}
	}, [luckyDraw.address, luckyDraw.abi, ethersSigner]);

	const refreshHandles = useCallback(async () => {
		if (!luckyDraw.address || !ethersReadonlyProvider) return;
		try {
			setMessage("Fetching encrypted lottery results from the blockchain...");
			const contract = new ethers.Contract(luckyDraw.address, luckyDraw.abi, ethersReadonlyProvider);
			const [rh, wi, wa, wd] = await Promise.all([
				contract.getEncryptedRandom(),
				contract.getEncryptedWinnerIndex(),
				contract.getEncryptedWinnerAddress(),
				contract.getEncryptedWinnerDistance()
			]);
			setRandHandle(rh);
			setWinnerIdxHandle(wi);
			setWinnerAddrHandle(wa);
			setWinnerDistHandle(wd);
			setMessage("Encrypted data has been successfully retrieved and updated.");
		} catch (e: any) {
			const errorMsg = e?.message ?? String(e);
			setMessage(`Failed to fetch encrypted data. ${errorMsg}`);
		}
	}, [luckyDraw.address, luckyDraw.abi, ethersReadonlyProvider]);

	const decryptResults = useCallback(async () => {
		if (!instance || !luckyDraw.address || !ethersSigner) return;
		if (!randHandle && !winnerIdxHandle && !winnerAddrHandle && !winnerDistHandle) {
			setMessage("No encrypted data available to decrypt. Please refresh encrypted data first.");
			return;
		}
		try {
			setMessage("Preparing decryption signature for secure access...");
			const sig = await FhevmDecryptionSignature.loadOrSign(
				instance,
				[luckyDraw.address],
				ethersSigner,
				fhevmDecryptionSignatureStorage
			);
			if (!sig) {
				setMessage("Unable to create decryption signature. Please check your permissions.");
				return;
			}
			const items: { handle: string; contractAddress: string }[] = [];
			if (randHandle) items.push({ handle: randHandle, contractAddress: luckyDraw.address });
			if (winnerIdxHandle) items.push({ handle: winnerIdxHandle, contractAddress: luckyDraw.address });
			if (winnerAddrHandle) items.push({ handle: winnerAddrHandle, contractAddress: luckyDraw.address });
			if (winnerDistHandle) items.push({ handle: winnerDistHandle, contractAddress: luckyDraw.address });

			setMessage("Decrypting lottery results...");
			const res = await instance.userDecrypt(
				items,
				sig.privateKey,
				sig.publicKey,
				sig.signature,
				sig.contractAddresses,
				sig.userAddress,
				sig.startTimestamp,
				sig.durationDays
			);
			setMessage("Decryption completed successfully! Results are now visible.");
			if (randHandle) setRandClear(res[randHandle]);
			if (winnerIdxHandle) setWinnerIdxClear(res[winnerIdxHandle]);
			if (winnerAddrHandle) {
				// eaddress decrypts to formatted address string (from formatAccordingToType)
				const n = res[winnerAddrHandle];
				if (typeof n === "string") {
					// Already formatted address string
					setWinnerAddrClear(ethers.getAddress(n));
				} else {
					// BigInt, convert to hex address (shouldn't happen in mock mode, but handle it)
					const hexStr = n.toString(16).padStart(40, "0");
					const addrHex = hexStr.startsWith("0x") ? hexStr : "0x" + hexStr;
					setWinnerAddrClear(ethers.getAddress(addrHex));
				}
			}
			if (winnerDistHandle) setWinnerDistClear(res[winnerDistHandle]);
		} catch (e: any) {
			const errorMsg = e?.message ?? String(e);
			setMessage(`Decryption failed. ${errorMsg}`);
		}
	}, [
		instance,
		luckyDraw.address,
		ethersSigner,
		fhevmDecryptionSignatureStorage,
		randHandle,
		winnerIdxHandle,
		winnerAddrHandle,
		winnerDistHandle
	]);

	const fetchParticipants = useCallback(async () => {
		if (!luckyDraw.address || !ethersReadonlyProvider) return;
		try {
			setMessage("Fetching participants...");
			const contract = new ethers.Contract(luckyDraw.address, luckyDraw.abi, ethersReadonlyProvider);
			const count = await contract.getParticipantsCount();
			const countNum = Number(count);
			setParticipantsCount(countNum);

			if (countNum === 0) {
				setParticipants([]);
				setMessage("No participants have entered the lottery yet.");
				return;
			}

			const participantPromises: Promise<string>[] = [];
			for (let i = 0; i < countNum; i++) {
				participantPromises.push(contract.getParticipant(i));
			}
			const addresses = await Promise.all(participantPromises);
			setParticipants(addresses);
			setMessage(`Successfully retrieved ${countNum} participant${countNum === 1 ? '' : 's'}.`);
		} catch (e: any) {
			const errorMsg = e?.message ?? String(e);
			setMessage(`Failed to fetch participants. ${errorMsg}`);
		}
	}, [luckyDraw.address, luckyDraw.abi, ethersReadonlyProvider]);

	const checkOwner = useCallback(async (): Promise<string | undefined> => {
		if (!luckyDraw.address || !ethersReadonlyProvider) return undefined;
		try {
			const contract = new ethers.Contract(luckyDraw.address, luckyDraw.abi, ethersReadonlyProvider);
			const owner = await contract.owner();
			return owner;
		} catch (e: any) {
			return undefined;
		}
	}, [luckyDraw.address, luckyDraw.abi, ethersReadonlyProvider]);

	const resetRound = useCallback(async () => {
		if (!luckyDraw.address || !ethersSigner) return;
		try {
			setMessage("Starting a new lottery round...");
			const contract = new ethers.Contract(luckyDraw.address, luckyDraw.abi, ethersSigner);
			const tx = await contract.resetRound();
			setMessage(`Transaction submitted. Initializing new round...`);
			await tx.wait();
			setMessage("New round started successfully! Participants can now enter.");
			// Clear previous results
			setRandHandle(undefined);
			setWinnerIdxHandle(undefined);
			setWinnerAddrHandle(undefined);
			setWinnerDistHandle(undefined);
			setRandClear(undefined);
			setWinnerIdxClear(undefined);
			setWinnerAddrClear(undefined);
			setWinnerDistClear(undefined);
			setParticipants([]);
			setParticipantsCount(undefined);
			// Refresh isOpen status
			await fetchIsOpen();
		} catch (e: any) {
			const errorMsg = e?.message ?? String(e);
			setMessage(`Failed to start new round. ${errorMsg}`);
		}
	}, [luckyDraw.address, luckyDraw.abi, ethersSigner, fetchIsOpen]);

	return {
		luckyDraw,
		message,
		randHandle,
		winnerIdxHandle,
		winnerAddrHandle,
		winnerDistHandle,
		randClear,
		winnerIdxClear,
		winnerAddrClear,
		winnerDistClear,
		participants,
		participantsCount,
		isOpen,
		enter,
		closeAndPickWinner,
		resetRound,
		grantMeAccess,
		refreshHandles,
		decryptResults,
		fetchParticipants,
		checkOwner,
		fetchIsOpen
	};
}


