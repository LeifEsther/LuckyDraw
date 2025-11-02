import { SDK_CDN_URL, SDK_LOCAL_URL } from "./constants";
import type { FhevmWindowType } from "../fhevmTypes";

export function isFhevmWindowType(w: any, trace?: (...args: any[]) => void): w is FhevmWindowType {
	const ok = typeof w === "object" && w !== null && "relayerSDK" in w;
	if (!ok && trace) trace("window.relayerSDK not found");
	return ok;
}

export function isFhevmRelayerSDKType(obj: any, trace?: (...args: any[]) => void): boolean {
	const ok =
		obj &&
		typeof obj === "object" &&
		obj !== null &&
		"initSDK" in obj &&
		"createInstance" in obj &&
		"ZamaEthereumConfig" in obj;
	if (!ok && trace) trace("relayerSDK invalid");
	return ok;
}

export class RelayerSDKLoader {
	private _trace?: (...args: any[]) => void;
	constructor(options: { trace?: (...args: any[]) => void }) {
		this._trace = options.trace;
	}
	public load(): Promise<void> {
		return new Promise((resolve, reject) => {
			if ("relayerSDK" in window) {
				// Validate
				if (!isFhevmRelayerSDKType((window as FhevmWindowType).relayerSDK, this._trace)) {
					reject(new Error("SDK object invalid"));
					return;
				}
				resolve();
				return;
			}
			const loadFrom = (src: string, onFail?: () => void) => {
				const script = document.createElement("script");
				script.src = src;
				script.type = "text/javascript";
				script.async = true;
				script.onload = () => {
					if (!isFhevmWindowType(window, this._trace)) {
						reject(new Error("window.relayerSDK invalid"));
						return;
					}
					if (!isFhevmRelayerSDKType((window as FhevmWindowType).relayerSDK, this._trace)) {
						reject(new Error("relayerSDK loaded but invalid shape"));
						return;
					}
					resolve();
				};
				script.onerror = () => {
					if (onFail) {
						onFail();
					} else {
						reject(new Error(`Failed to load Relayer SDK from ${src}`));
					}
				};
				document.head.appendChild(script);
			};
			// Try CDN first, fallback to local file
			loadFrom(SDK_CDN_URL, () => loadFrom(SDK_LOCAL_URL));
		});
	}
}


