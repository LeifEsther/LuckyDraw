import { useCallback, useEffect, useRef, useState } from "react";
import type { FhevmInstance } from "./fhevmTypes";
import { createFhevmInstance, type FhevmRelayerStatusType, FhevmAbortError } from "./internal/fhevm";

export type FhevmGoState = "idle" | "loading" | "ready" | "error";

export function useFhevm(parameters: {
	provider: any;
	chainId: number | undefined;
	enabled?: boolean;
	initialMockChains?: Readonly<Record<number, string>>;
}): {
	instance: FhevmInstance | undefined;
	refresh: () => void;
	error: Error | undefined;
	status: FhevmGoState;
	detailedStatus: string | undefined;
	isMock: boolean | undefined;
} {
	const { provider, chainId, enabled = true, initialMockChains } = parameters;

	const [instance, _setInstance] = useState<FhevmInstance | undefined>(undefined);
	const [status, _setStatus] = useState<FhevmGoState>("idle");
	const [error, _setError] = useState<Error | undefined>(undefined);
	const [detailedStatus, _setDetailedStatus] = useState<string | undefined>(undefined);
	const [isMock, _setIsMock] = useState<boolean | undefined>(undefined);
	const _providerRef = useRef<any>(provider);
	const _chainIdRef = useRef<number | undefined>(chainId);
	const _abortControllerRef = useRef<AbortController | null>(null);
	const _mockChainsRef = useRef<Record<number, string>>({ ...(initialMockChains ?? {}) });

	// Update refs when provider or chainId changes
	useEffect(() => {
		_providerRef.current = provider;
		_chainIdRef.current = chainId;
	}, [provider, chainId]);

	const refresh = useCallback(() => {
		if (_abortControllerRef.current) {
			_abortControllerRef.current.abort();
			_abortControllerRef.current = null;
		}
		_providerRef.current = provider;
		_chainIdRef.current = chainId;
		_setInstance(undefined);
		_setError(undefined);
		_setStatus("idle");
		_setDetailedStatus(undefined);
		_setIsMock(undefined);
	}, [provider, chainId]);

	useEffect(() => {
		const isRunning = enabled && provider !== undefined && chainId !== undefined;
		if (!isRunning || !provider) return;
		
		// Abort previous instance creation if any
		if (_abortControllerRef.current) {
			_abortControllerRef.current.abort();
		}
		
		_abortControllerRef.current = new AbortController();
		const abortController = _abortControllerRef.current;

		const run = async () => {
			try {
				_setStatus("loading");
				_setError(undefined);
				_setDetailedStatus("Initializing FHEVM connection...");
				const currentChainId = _chainIdRef.current;
				const isMockChain = currentChainId === 31337 || _mockChainsRef.current[currentChainId || 0] !== undefined;
				const ins = await createFhevmInstance({
					signal: abortController.signal,
					provider: _providerRef.current!,
					mockChains: _mockChainsRef.current,
					onStatusChange: (s: FhevmRelayerStatusType) => {
						console.log(`[useFhevm] status: ${s}`);
						const statusMessages: Record<FhevmRelayerStatusType, string> = {
							"sdk-loading": "Loading FHEVM SDK...",
							"sdk-loaded": "FHEVM SDK loaded successfully",
							"sdk-initializing": "Initializing FHEVM SDK...",
							"sdk-initialized": "FHEVM SDK initialized",
							"creating": "Creating FHEVM instance..."
						};
						_setDetailedStatus(statusMessages[s] || s);
					}
				});
				if (abortController.signal.aborted) return;
				_setInstance(ins);
				_setIsMock(isMockChain);
				_setStatus("ready");
				_setDetailedStatus("FHEVM connection established");
			} catch (e) {
				if (abortController.signal.aborted) return;
				if (e instanceof FhevmAbortError) return;
				_setInstance(undefined);
				_setError(e as Error);
				_setStatus("error");
				_setDetailedStatus(`Connection error: ${(e as Error).message}`);
			}
		};
		run();

		return () => {
			abortController.abort();
		};
	}, [enabled, provider, chainId]);

	return { instance, refresh, error, status, detailedStatus, isMock };
}


