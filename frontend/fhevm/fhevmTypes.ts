export type FhevmInstanceConfigPublicKey = {
	id: string;
	data: string;
};

export type FhevmInstanceConfigPublicParams = {
	"2048": {
		paramsId: string;
		params: string;
	};
};

export type FhevmStoredPublicKey = {
	publicKeyId: string;
	publicKey: string;
};

export type FhevmStoredPublicParams = {
	paramsId: string;
	params: string;
};

export type FhevmInstanceConfig = {
	aclContractAddress: `0x${string}`;
	kmsContractAddress: `0x${string}`;
	inputVerifierContractAddress: `0x${string}`;
	verifyingContractAddressDecryption: `0x${string}`;
	verifyingContractAddressInputVerification: `0x${string}`;
	gatewayChainId: number;
	chainId: number;
	network: any;
	publicKey?: FhevmInstanceConfigPublicKey;
	publicParams?: FhevmInstanceConfigPublicParams | null;
};

export type EIP712Type = {
	domain: any;
	types: any;
	message: any;
};

export type EncryptedInputBuffer = {
	add8: (v: bigint) => void;
	add16: (v: bigint) => void;
	add32: (v: bigint) => void;
	add64: (v: bigint) => void;
	add128: (v: bigint) => void;
	add256: (v: bigint) => void;
	addBool: (v: boolean) => void;
	addAddress: (address: string) => void;
	encrypt: () => Promise<{ handles: string[]; inputProof: string }>;
};

export type FhevmInstance = {
	createEncryptedInput: (contractAddress: string, userAddress: string) => EncryptedInputBuffer;
	userDecrypt: (
		items: { handle: string; contractAddress: string }[],
		privateKey: string,
		publicKey: string,
		signature: string,
		contractAddresses: string[],
		userAddress: string,
		startTimestamp: number,
		durationDays: number
	) => Promise<Record<string, bigint>>;

	decryptPublic: (contractAddress: string, handle: string) => Promise<bigint>;

	createEIP712: (
		publicKey: string,
		contractAddresses: string[],
		startTimestamp: number,
		durationDays: number
	) => EIP712Type;

	generateKeypair: () => { publicKey: string; privateKey: string };

	getPublicKey: () => FhevmStoredPublicKey | null;
	getPublicParams: (degree: 2048) => FhevmStoredPublicParams | null;
};

export type FhevmWindowType = Window & {
	relayerSDK: any & {
		__initialized__?: boolean;
		ZamaEthereumConfig: Omit<FhevmInstanceConfig, "network">;
		initSDK: (opts?: any) => Promise<boolean>;
		createInstance: (config: FhevmInstanceConfig) => Promise<FhevmInstance>;
	};
};

export type FhevmInitSDKOptions = any;
export type FhevmInitSDKType = (options?: FhevmInitSDKOptions) => Promise<boolean>;
export type FhevmLoadSDKType = () => Promise<void>;
export type Eip1193Provider = any;

// Types updated in relayer-sdk 0.3.x
import type * as RelayerSDKBundle from "@zama-fhe/relayer-sdk/bundle";
export type UserDecryptResults = RelayerSDKBundle.UserDecryptResults;
// Backward compatible alias
export type DecryptedResults = UserDecryptResults;


