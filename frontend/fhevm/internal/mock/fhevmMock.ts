//////////////////////////////////////////////////////////////////////////
//
// WARNING!!
// ALWAYS USE DYNAMIC IMPORT FOR THIS FILE TO AVOID INCLUDING THE ENTIRE
// FHEVM MOCK LIB IN THE FINAL PRODUCTION BUNDLE!!
//
//////////////////////////////////////////////////////////////////////////

import { Contract, JsonRpcProvider } from "ethers";
import { MockFhevmInstance } from "@fhevm/mock-utils";
import type { FhevmInstance } from "../../fhevmTypes";

export const fhevmMockCreateInstance = async (parameters: {
	rpcUrl: string;
	chainId: number;
	metadata: {
		ACLAddress: `0x${string}`;
		InputVerifierAddress: `0x${string}`;
		KMSVerifierAddress: `0x${string}`;
	};
}): Promise<FhevmInstance> => {
	const provider = new JsonRpcProvider(parameters.rpcUrl);

	// Resolve InputVerifier EIP712 domain to get the verifyingContract and (optionally) chainId
	const inputVerifierContract = new Contract(
		parameters.metadata.InputVerifierAddress,
		[
			"function eip712Domain() external view returns (bytes1, string, string, uint256, address, bytes32, uint256[])"
		],
		provider
	);
	let verifyingContractAddressInputVerification: `0x${string}` = parameters.metadata.InputVerifierAddress;
	let gatewayChainId = parameters.chainId;
	try {
		const domain = await inputVerifierContract.eip712Domain();
		// index 4: verifyingContract
		if (domain && domain[4]) {
			verifyingContractAddressInputVerification = domain[4] as `0x${string}`;
		}
		// index 3: chainId (uint256)
		if (domain && domain[3]) {
			const v = Number(domain[3]);
			if (Number.isFinite(v) && v > 0) gatewayChainId = v;
		}
	} catch {
		// Fallbacks already set
	}

	const instance = await MockFhevmInstance.create(
		provider,
		provider,
		{
			aclContractAddress: parameters.metadata.ACLAddress,
			chainId: parameters.chainId,
			gatewayChainId,
			inputVerifierContractAddress: parameters.metadata.InputVerifierAddress,
			kmsContractAddress: parameters.metadata.KMSVerifierAddress,
			// In most cases, verifyingContract === contract address
			verifyingContractAddressDecryption: parameters.metadata.KMSVerifierAddress,
			verifyingContractAddressInputVerification
		},
		{
			inputVerifierProperties: {},
			kmsVerifierProperties: {}
		}
	);
	
	// Add decryptPublic method to the instance
	(instance as any).decryptPublic = async (contractAddress: string, handle: string): Promise<bigint> => {
		const results = await instance.publicDecrypt([handle]);
		const value = results.clearValues[handle as `0x${string}`];
		if (typeof value === "bigint") {
			return value;
		}
		if (typeof value === "number") {
			return BigInt(value);
		}
		if (typeof value === "string") {
			return BigInt(value);
		}
		if (typeof value === "boolean") {
			return value ? BigInt(1) : BigInt(0);
		}
		throw new Error(`Unable to decrypt handle ${handle} as bigint`);
	};
	
	return instance as unknown as FhevmInstance;
};


