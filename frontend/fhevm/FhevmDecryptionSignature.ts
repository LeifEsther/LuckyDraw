import type { EIP712Type } from "./fhevmTypes";
import type { FhevmInstance } from "./fhevmTypes";
import type { GenericStringStorage } from "./GenericStringStorage";
import { ethers } from "ethers";

export type FhevmDecryptionSignatureType = {
	publicKey: string;
	privateKey: string;
	signature: string;
	startTimestamp: number;
	durationDays: number;
	userAddress: `0x${string}`;
	contractAddresses: `0x${string}`[];
	eip712: EIP712Type;
};

export class FhevmDecryptionSignature {
	public publicKey: string;
	public privateKey: string;
	public signature: string;
	public startTimestamp: number;
	public durationDays: number;
	public userAddress: `0x${string}`;
	public contractAddresses: `0x${string}`[];
	public eip712: EIP712Type;

	constructor(parameters: FhevmDecryptionSignatureType) {
		this.publicKey = parameters.publicKey;
		this.privateKey = parameters.privateKey;
		this.signature = parameters.signature;
		this.startTimestamp = parameters.startTimestamp;
		this.durationDays = parameters.durationDays;
		this.userAddress = parameters.userAddress;
		this.contractAddresses = parameters.contractAddresses;
		this.eip712 = parameters.eip712;
	}

	isValid(): boolean {
		return Date.now() / 1000 < this.startTimestamp + this.durationDays * 24 * 60 * 60;
	}

	toJSON(): string {
		return JSON.stringify({
			publicKey: this.publicKey,
			privateKey: this.privateKey,
			signature: this.signature,
			startTimestamp: this.startTimestamp,
			durationDays: this.durationDays,
			userAddress: this.userAddress,
			contractAddresses: this.contractAddresses,
			eip712: this.eip712
		});
	}

	static fromJSON(v: string): FhevmDecryptionSignature {
		const o = JSON.parse(v);
		return new FhevmDecryptionSignature(o as FhevmDecryptionSignatureType);
	}

	static async loadFromGenericStringStorage(
		storage: GenericStringStorage,
		instance: FhevmInstance,
		contractAddresses: string[],
		userAddress: string,
		publicKey?: string
	): Promise<FhevmDecryptionSignature | null> {
		try {
			const storageKey = FhevmDecryptionSignatureStorageKey.create(
				instance,
				contractAddresses,
				userAddress,
				publicKey
			);
			const result = await storage.getItem(storageKey.key);
			if (!result) return null;
			const kps = FhevmDecryptionSignature.fromJSON(result);
			return kps.isValid() ? kps : null;
		} catch {
			return null;
		}
	}

	static async new(
		instance: FhevmInstance,
		contractAddresses: string[],
		publicKey: string,
		privateKey: string,
		signer: ethers.Signer
	): Promise<FhevmDecryptionSignature | null> {
		try {
			const userAddress = (await signer.getAddress()) as `0x${string}`;
			const startTimestamp = Math.floor(Date.now() / 1000);
			const durationDays = 365;
			const eip712 = instance.createEIP712(publicKey, contractAddresses, startTimestamp, durationDays);
			// Sign typed data
			// @ts-ignore signature type
			const signature = await (signer as any).signTypedData(
				eip712.domain,
				{ UserDecryptRequestVerification: eip712.types.UserDecryptRequestVerification },
				eip712.message
			);
			return new FhevmDecryptionSignature({
				publicKey,
				privateKey,
				contractAddresses: contractAddresses as `0x${string}`[],
				startTimestamp,
				durationDays,
				signature,
				eip712: eip712 as EIP712Type,
				userAddress
			});
		} catch {
			return null;
		}
	}

	static async loadOrSign(
		instance: FhevmInstance,
		contractAddresses: string[],
		signer: ethers.Signer,
		storage: GenericStringStorage,
		keyPair?: { publicKey: string; privateKey: string }
	): Promise<FhevmDecryptionSignature | null> {
		const userAddress = (await signer.getAddress()) as `0x${string}`;
		// Try cache
		const cached = await FhevmDecryptionSignature.loadFromGenericStringStorage(
			storage,
			instance,
			contractAddresses,
			userAddress,
			keyPair?.publicKey
		);
		if (cached) return cached;
		const { publicKey, privateKey } = keyPair ?? instance.generateKeypair();
		const sig = await FhevmDecryptionSignature.new(
			instance,
			contractAddresses,
			publicKey,
			privateKey,
			signer
		);
		if (!sig) return null;
		await sig.saveToGenericStringStorage(storage, instance, Boolean(keyPair?.publicKey));
		return sig;
	}

	async saveToGenericStringStorage(
		storage: GenericStringStorage,
		instance: FhevmInstance,
		withPublicKeyInKey: boolean
	): Promise<void> {
		const storageKey = FhevmDecryptionSignatureStorageKey.create(
			instance,
			this.contractAddresses,
			this.userAddress,
			withPublicKeyInKey ? this.publicKey : undefined
		);
		await storage.setItem(storageKey.key, this.toJSON());
	}
}

class FhevmDecryptionSignatureStorageKey {
	static create(
		instance: FhevmInstance,
		contractAddresses: string[],
		userAddress: string,
		publicKey?: string
	): { key: string } {
		let publicKeyId = "nopub";
		try {
			publicKeyId = instance.getPublicKey()?.publicKeyId ?? "nopub";
		} catch {
			// Mock mode doesn't support getPublicKey(), use default
			publicKeyId = "mock";
		}
		const base = [
			"FHEVM:DECRYPTION_SIGNATURE",
			String(contractAddresses.join(",")),
			String(userAddress),
			String(publicKeyId)
		];
		if (publicKey) {
			base.push(publicKey.slice(0, 16));
		}
		return { key: base.join("|") };
	}
}


