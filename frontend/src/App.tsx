import { useCallback, useEffect, useMemo, useState } from "react";
import { BrowserProvider, ethers } from "ethers";
import { useFhevm } from "../fhevm/useFhevm";
import { GenericStringInMemoryStorage } from "../fhevm/GenericStringStorage";
import { useLuckyDraw } from "../hooks/useLuckyDraw";

// Main application panel types
type Panel = "enter" | "results" | "admin";

export function App() {
	const [provider, setProvider] = useState<any>();
	const [chainId, setChainId] = useState<number | undefined>(undefined);
	const [accounts, setAccounts] = useState<string[]>([]);
	const [ethersSigner, setEthersSigner] = useState<ethers.Signer | undefined>(undefined);
	const [ethersReadonlyProvider, setEthersReadonlyProvider] = useState<ethers.Provider | undefined>(undefined);
	const [value, setValue] = useState<number>(0);
	const [activePanel, setActivePanel] = useState<Panel>("enter");
	const [isOwner, setIsOwner] = useState<boolean>(false);
	const [ownerAddress, setOwnerAddress] = useState<string | undefined>(undefined);

	const fhevmDecryptionSignatureStorage = useMemo(() => new GenericStringInMemoryStorage(), []);

	const connect = useCallback(async () => {
		if (!("ethereum" in window)) {
			alert("Please install MetaMask");
			return;
		}
		const eth = (window as any).ethereum;
		await eth.request({ method: "eth_requestAccounts" });
		const browserProvider = new BrowserProvider(eth);
		const signer = await browserProvider.getSigner();
		const cid = Number.parseInt((await eth.request({ method: "eth_chainId" })) as string, 16);

		setProvider(eth);
		setChainId(cid);
		setEthersSigner(signer);
		setEthersReadonlyProvider(browserProvider);
		setAccounts([await signer.getAddress()]);

		eth.on?.("chainChanged", (hex: string) => {
			setChainId(Number.parseInt(hex, 16));
		});
		eth.on?.("accountsChanged", async (accs: string[]) => {
			setAccounts(accs);
			if (accs.length > 0) {
				const signer = await browserProvider.getSigner();
				setEthersSigner(signer);
			} else {
				setEthersSigner(undefined);
			}
		});
	}, []);

	const disconnect = useCallback(() => {
		setProvider(undefined);
		setChainId(undefined);
		setEthersSigner(undefined);
		setEthersReadonlyProvider(undefined);
		setAccounts([]);
		setIsOwner(false);
		setOwnerAddress(undefined);
	}, []);

	const { instance: fhevmInstance, status: fhevmStatus, error: fhevmError, detailedStatus: fhevmDetailedStatus } = useFhevm({
		provider,
		chainId,
		initialMockChains: { 31337: "http://localhost:8545" },
		enabled: true
	});

	const luckyDraw = useLuckyDraw({
		instance: fhevmInstance,
		fhevmDecryptionSignatureStorage,
		eip1193Provider: provider,
		chainId,
		ethersSigner,
		ethersReadonlyProvider
	});

	useEffect(() => {
		const checkOwnerStatus = async () => {
			if (luckyDraw.luckyDraw.address && accounts.length > 0 && ethersReadonlyProvider) {
				const owner = await luckyDraw.checkOwner();
				if (owner) {
					setOwnerAddress(owner);
					setIsOwner(owner.toLowerCase() === accounts[0].toLowerCase());
				}
				// Fetch isOpen status
				await luckyDraw.fetchIsOpen();
			} else {
				setIsOwner(false);
				setOwnerAddress(undefined);
			}
		};
		checkOwnerStatus();
	}, [luckyDraw.luckyDraw.address, accounts, ethersReadonlyProvider, luckyDraw.checkOwner, luckyDraw.fetchIsOpen]);

	const getFhevmStatusText = () => {
		if (fhevmError) {
			return "Connection Error";
		}
		if (fhevmStatus === "ready") {
			return "Connected";
		}
		if (fhevmStatus === "loading") {
			return fhevmDetailedStatus || "Connecting...";
		}
		return "Not Connected";
	};

	const getFhevmStatusColor = () => {
		if (fhevmError) return "#ef4444";
		if (fhevmStatus === "ready") return "#22c55e";
		if (fhevmStatus === "loading") return "#f59e0b";
		return "#6b7280";
	};

	// Format Ethereum address for display (first 6 + last 4 chars)
	const formatAddress = (addr: string) => {
		if (!addr || addr === "-") return "-";
		return `${addr.slice(0, 6)}...${addr.slice(-4)}`;
	};

	return (
		<div style={{
			minHeight: "100vh",
			backgroundColor: "#000000",
			color: "#e5e7eb",
			fontFamily: "Inter, -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif",
			display: "flex"
		}}>
			{/* Sidebar */}
			<div style={{
				width: "260px",
				backgroundColor: "#111111",
				borderRight: "1px solid #1f1f1f",
				padding: "24px 0",
				display: "flex",
				flexDirection: "column",
				position: "sticky",
				top: 0,
				height: "100vh",
				overflowY: "auto"
			}}>
				{/* Logo/Title */}
				<div style={{
					padding: "0 24px 32px 24px",
					borderBottom: "1px solid #1f1f1f"
				}}>
					<h1 style={{
						fontSize: "24px",
						fontWeight: 700,
						margin: 0,
						color: "#ffffff"
					}}>
						Lucky Draw
					</h1>
					<p style={{
						fontSize: "12px",
						color: "#9ca3af",
						margin: "4px 0 0 0"
					}}>
						Encrypted Lottery
					</p>
				</div>

				{/* Navigation */}
				<nav style={{
					flex: 1,
					padding: "24px 0"
				}}>
					<button
						onClick={() => setActivePanel("enter")}
						style={{
							width: "100%",
							padding: "12px 24px",
							backgroundColor: activePanel === "enter" ? "#1a1a1a" : "transparent",
							color: activePanel === "enter" ? "#ffffff" : "#9ca3af",
							border: "none",
							borderLeft: activePanel === "enter" ? "3px solid #3b82f6" : "3px solid transparent",
							cursor: "pointer",
							textAlign: "left",
							fontSize: "14px",
							fontWeight: activePanel === "enter" ? 600 : 400,
							transition: "all 0.2s"
						}}
						onMouseOver={(e) => {
							if (activePanel !== "enter") {
								e.currentTarget.style.backgroundColor = "#1a1a1a";
								e.currentTarget.style.color = "#e5e7eb";
							}
						}}
						onMouseOut={(e) => {
							if (activePanel !== "enter") {
								e.currentTarget.style.backgroundColor = "transparent";
								e.currentTarget.style.color = "#9ca3af";
							}
						}}
					>
						Enter Lottery
					</button>
					<button
						onClick={() => setActivePanel("results")}
						style={{
							width: "100%",
							padding: "12px 24px",
							backgroundColor: activePanel === "results" ? "#1a1a1a" : "transparent",
							color: activePanel === "results" ? "#ffffff" : "#9ca3af",
							border: "none",
							borderLeft: activePanel === "results" ? "3px solid #3b82f6" : "3px solid transparent",
							cursor: "pointer",
							textAlign: "left",
							fontSize: "14px",
							fontWeight: activePanel === "results" ? 600 : 400,
							transition: "all 0.2s"
						}}
						onMouseOver={(e) => {
							if (activePanel !== "results") {
								e.currentTarget.style.backgroundColor = "#1a1a1a";
								e.currentTarget.style.color = "#e5e7eb";
							}
						}}
						onMouseOut={(e) => {
							if (activePanel !== "results") {
								e.currentTarget.style.backgroundColor = "transparent";
								e.currentTarget.style.color = "#9ca3af";
							}
						}}
					>
						View Results
					</button>
					{isOwner && (
						<button
							onClick={() => setActivePanel("admin")}
							style={{
								width: "100%",
								padding: "12px 24px",
								backgroundColor: activePanel === "admin" ? "#1a1a1a" : "transparent",
								color: activePanel === "admin" ? "#ffffff" : "#9ca3af",
								border: "none",
								borderLeft: activePanel === "admin" ? "3px solid #3b82f6" : "3px solid transparent",
								cursor: "pointer",
								textAlign: "left",
								fontSize: "14px",
								fontWeight: activePanel === "admin" ? 600 : 400,
								transition: "all 0.2s"
							}}
							onMouseOver={(e) => {
								if (activePanel !== "admin") {
									e.currentTarget.style.backgroundColor = "#1a1a1a";
									e.currentTarget.style.color = "#e5e7eb";
								}
							}}
							onMouseOut={(e) => {
								if (activePanel !== "admin") {
									e.currentTarget.style.backgroundColor = "transparent";
									e.currentTarget.style.color = "#9ca3af";
								}
							}}
						>
							Administration
						</button>
					)}
				</nav>

				{/* Connection Status */}
				<div style={{
					padding: "24px",
					borderTop: "1px solid #1f1f1f"
				}}>
					<div style={{
						display: "flex",
						justifyContent: "space-between",
						alignItems: "center",
						marginBottom: "16px"
					}}>
						<div>
							<h3 style={{
								fontSize: "14px",
								fontWeight: 600,
								margin: "0 0 8px 0",
								color: "#ffffff"
							}}>
								Wallet Connection
							</h3>
							{accounts.length === 0 ? (
								<button
									onClick={connect}
									style={{
										width: "100%",
										padding: "10px 16px",
										backgroundColor: "#3b82f6",
										color: "#ffffff",
										border: "none",
										borderRadius: "6px",
										fontSize: "13px",
										fontWeight: 600,
										cursor: "pointer"
									}}
								>
									Connect MetaMask
								</button>
							) : (
								<>
									<div style={{
										fontSize: "12px",
										color: "#9ca3af",
										marginBottom: "8px"
									}}>
										{formatAddress(accounts[0])}
									</div>
									<button
										onClick={disconnect}
										style={{
											width: "100%",
											padding: "8px 16px",
											backgroundColor: "#ef4444",
											color: "#ffffff",
											border: "none",
											borderRadius: "6px",
											fontSize: "12px",
											fontWeight: 600,
											cursor: "pointer"
										}}
									>
										Disconnect
									</button>
								</>
							)}
						</div>
					</div>
					<div style={{
						backgroundColor: "#1a1a1a",
						padding: "12px",
						borderRadius: "6px",
						border: "1px solid #2a2a2a"
					}}>
						<div style={{
							display: "flex",
							justifyContent: "space-between",
							alignItems: "center",
							marginBottom: "8px"
						}}>
							<div style={{
								fontSize: "12px",
								color: "#9ca3af"
							}}>
								FHEVM Status
							</div>
							<div style={{
								display: "flex",
								alignItems: "center",
								gap: "6px"
							}}>
								<div style={{
									width: "6px",
									height: "6px",
									borderRadius: "50%",
									backgroundColor: getFhevmStatusColor()
								}} />
								<div style={{
									fontSize: "11px",
									fontWeight: 600,
									color: getFhevmStatusColor()
								}}>
									{getFhevmStatusText()}
								</div>
							</div>
						</div>
						{chainId && (
							<div style={{
								fontSize: "11px",
								color: "#6b7280"
							}}>
								Network: {chainId}
							</div>
						)}
					</div>
				</div>
			</div>

			{/* Main Content */}
			<div style={{
				flex: 1,
				padding: "40px",
				overflowY: "auto"
			}}>
				{/* Enter Lottery Panel */}
				{activePanel === "enter" && (
					<div>
						<h2 style={{
							fontSize: "32px",
							fontWeight: 700,
							margin: "0 0 8px 0",
							color: "#ffffff"
						}}>
							Enter Lottery
						</h2>
						<p style={{
							fontSize: "16px",
							color: "#9ca3af",
							marginBottom: "32px"
						}}>
							Submit your encrypted number to participate in the lottery.
						</p>
						<div style={{
							backgroundColor: "#111111",
							border: "1px solid #1f1f1f",
							borderRadius: "12px",
							padding: "32px",
							maxWidth: "600px"
						}}>
							<div style={{
								marginBottom: "24px"
							}}>
								<label style={{
									display: "block",
									fontSize: "14px",
									color: "#9ca3af",
									marginBottom: "8px",
									fontWeight: 500
								}}>
									Your Number (0-999)
								</label>
								<input
									type="number"
									min={0}
									max={999}
									value={value}
									onChange={(e) => setValue(Number(e.target.value))}
									style={{
										width: "100%",
										padding: "12px 16px",
										backgroundColor: "#1a1a1a",
										border: "1px solid #2a2a2a",
										borderRadius: "8px",
										color: "#ffffff",
										fontSize: "16px",
										fontFamily: "inherit"
									}}
								/>
							</div>
							{luckyDraw.isOpen === false && (
								<div style={{
									backgroundColor: "#1a1a1a",
									border: "1px solid #2a2a2a",
									borderRadius: "8px",
									padding: "12px 16px",
									marginBottom: "16px",
									display: "flex",
									alignItems: "center",
									gap: "8px"
								}}>
									<div style={{
										width: "8px",
										height: "8px",
										borderRadius: "50%",
										backgroundColor: "#ef4444"
									}} />
									<div style={{
										fontSize: "14px",
										color: "#ef4444"
									}}>
										The lottery round is currently closed. Please wait for a new round to start.
									</div>
								</div>
							)}
							<button
								onClick={() => luckyDraw.enter(value)}
								disabled={!luckyDraw.luckyDraw.address || !fhevmInstance || !ethersSigner || luckyDraw.isOpen === false}
								style={{
									width: "100%",
									padding: "14px 24px",
									backgroundColor: !luckyDraw.luckyDraw.address || !fhevmInstance || !ethersSigner || luckyDraw.isOpen === false ? "#1f1f1f" : "#10b981",
									color: "#ffffff",
									border: "none",
									borderRadius: "8px",
									fontSize: "16px",
									fontWeight: 600,
									cursor: !luckyDraw.luckyDraw.address || !fhevmInstance || !ethersSigner || luckyDraw.isOpen === false ? "not-allowed" : "pointer",
									opacity: !luckyDraw.luckyDraw.address || !fhevmInstance || !ethersSigner || luckyDraw.isOpen === false ? 0.5 : 1
								}}
							>
								Submit Entry
							</button>
						</div>
					</div>
				)}

				{/* View Results Panel */}
				{activePanel === "results" && (
					<div>
						<h2 style={{
							fontSize: "32px",
							fontWeight: 700,
							margin: "0 0 8px 0",
							color: "#ffffff"
						}}>
							View Results
						</h2>
						<p style={{
							fontSize: "16px",
							color: "#9ca3af",
							marginBottom: "32px"
						}}>
							View encrypted and decrypted lottery results.
						</p>

						{/* Action Buttons */}
						<div style={{
							backgroundColor: "#111111",
							border: "1px solid #1f1f1f",
							borderRadius: "12px",
							padding: "32px",
							marginBottom: "32px"
						}}>
							<h3 style={{
								fontSize: "20px",
								fontWeight: 600,
								margin: "0 0 20px 0",
								color: "#ffffff"
							}}>
								Actions
							</h3>
							<div style={{
								display: "flex",
								flexDirection: "column",
								gap: "12px"
							}}>
								<button
									onClick={luckyDraw.grantMeAccess}
									disabled={!luckyDraw.luckyDraw.address || !ethersSigner}
									style={{
										padding: "12px 20px",
										backgroundColor: !luckyDraw.luckyDraw.address || !ethersSigner ? "#1f1f1f" : "#6366f1",
										color: "#ffffff",
										border: "none",
										borderRadius: "8px",
										fontSize: "14px",
										fontWeight: 600,
										cursor: !luckyDraw.luckyDraw.address || !ethersSigner ? "not-allowed" : "pointer",
										opacity: !luckyDraw.luckyDraw.address || !ethersSigner ? 0.5 : 1
									}}
								>
									Grant Result Access
								</button>
								<button
									onClick={luckyDraw.refreshHandles}
									disabled={!luckyDraw.luckyDraw.address || !ethersReadonlyProvider}
									style={{
										padding: "12px 20px",
										backgroundColor: !luckyDraw.luckyDraw.address || !ethersReadonlyProvider ? "#1f1f1f" : "#f59e0b",
										color: "#ffffff",
										border: "none",
										borderRadius: "8px",
										fontSize: "14px",
										fontWeight: 600,
										cursor: !luckyDraw.luckyDraw.address || !ethersReadonlyProvider ? "not-allowed" : "pointer",
										opacity: !luckyDraw.luckyDraw.address || !ethersReadonlyProvider ? 0.5 : 1
									}}
								>
									Refresh Encrypted Data
								</button>
								<button
									onClick={luckyDraw.decryptResults}
									disabled={!luckyDraw.luckyDraw.address || !ethersSigner || !fhevmInstance}
									style={{
										padding: "12px 20px",
										backgroundColor: !luckyDraw.luckyDraw.address || !ethersSigner || !fhevmInstance ? "#1f1f1f" : "#06b6d4",
										color: "#ffffff",
										border: "none",
										borderRadius: "8px",
										fontSize: "14px",
										fontWeight: 600,
										cursor: !luckyDraw.luckyDraw.address || !ethersSigner || !fhevmInstance ? "not-allowed" : "pointer",
										opacity: !luckyDraw.luckyDraw.address || !ethersSigner || !fhevmInstance ? 0.5 : 1
									}}
								>
									Decrypt Results
								</button>
							</div>
						</div>

						{/* Results Display */}
						<div style={{
							display: "grid",
							gridTemplateColumns: "repeat(auto-fit, minmax(500px, 1fr))",
							gap: "32px"
						}}>
							{/* Encrypted Data */}
							<div style={{
								backgroundColor: "#111111",
								border: "1px solid #1f1f1f",
								borderRadius: "12px",
								padding: "32px"
							}}>
								<h3 style={{
									fontSize: "24px",
									fontWeight: 600,
									margin: "0 0 24px 0",
									color: "#ffffff"
								}}>
									Encrypted Data
								</h3>
								<div style={{
									display: "flex",
									flexDirection: "column",
									gap: "16px"
								}}>
									<div style={{
										backgroundColor: "#1a1a1a",
										padding: "16px",
										borderRadius: "8px",
										border: "1px solid #2a2a2a"
									}}>
										<div style={{
											fontSize: "12px",
											color: "#9ca3af",
											marginBottom: "6px"
										}}>
											Random Number
										</div>
										<div style={{
											fontSize: "14px",
											color: "#ffffff",
											fontFamily: "monospace",
											wordBreak: "break-all"
										}}>
											{luckyDraw.randHandle ?? "Not available"}
										</div>
									</div>
									<div style={{
										backgroundColor: "#1a1a1a",
										padding: "16px",
										borderRadius: "8px",
										border: "1px solid #2a2a2a"
									}}>
										<div style={{
											fontSize: "12px",
											color: "#9ca3af",
											marginBottom: "6px"
										}}>
											Winner Index
										</div>
										<div style={{
											fontSize: "14px",
											color: "#ffffff",
											fontFamily: "monospace",
											wordBreak: "break-all"
										}}>
											{luckyDraw.winnerIdxHandle ?? "Not available"}
										</div>
									</div>
									<div style={{
										backgroundColor: "#1a1a1a",
										padding: "16px",
										borderRadius: "8px",
										border: "1px solid #2a2a2a"
									}}>
										<div style={{
											fontSize: "12px",
											color: "#9ca3af",
											marginBottom: "6px"
										}}>
											Winner Address
										</div>
										<div style={{
											fontSize: "14px",
											color: "#ffffff",
											fontFamily: "monospace",
											wordBreak: "break-all"
										}}>
											{luckyDraw.winnerAddrHandle ?? "Not available"}
										</div>
									</div>
									<div style={{
										backgroundColor: "#1a1a1a",
										padding: "16px",
										borderRadius: "8px",
										border: "1px solid #2a2a2a"
									}}>
										<div style={{
											fontSize: "12px",
											color: "#9ca3af",
											marginBottom: "6px"
										}}>
											Winner Distance
										</div>
										<div style={{
											fontSize: "14px",
											color: "#ffffff",
											fontFamily: "monospace",
											wordBreak: "break-all"
										}}>
											{luckyDraw.winnerDistHandle ?? "Not available"}
										</div>
									</div>
								</div>
							</div>

							{/* Decrypted Results */}
							<div style={{
								backgroundColor: "#111111",
								border: "1px solid #1f1f1f",
								borderRadius: "12px",
								padding: "32px"
							}}>
								<h3 style={{
									fontSize: "24px",
									fontWeight: 600,
									margin: "0 0 24px 0",
									color: "#ffffff"
								}}>
									Decrypted Results
								</h3>
								<div style={{
									display: "flex",
									flexDirection: "column",
									gap: "16px"
								}}>
									<div style={{
										backgroundColor: "#1a1a1a",
										padding: "16px",
										borderRadius: "8px",
										border: "1px solid #2a2a2a"
									}}>
										<div style={{
											fontSize: "12px",
											color: "#9ca3af",
											marginBottom: "6px"
										}}>
											Random Number
										</div>
										<div style={{
											fontSize: "18px",
											color: "#10b981",
											fontWeight: 600,
											fontFamily: "monospace"
										}}>
											{luckyDraw.randClear !== undefined ? luckyDraw.randClear.toString() : "Not decrypted"}
										</div>
									</div>
									<div style={{
										backgroundColor: "#1a1a1a",
										padding: "16px",
										borderRadius: "8px",
										border: "1px solid #2a2a2a"
									}}>
										<div style={{
											fontSize: "12px",
											color: "#9ca3af",
											marginBottom: "6px"
										}}>
											Winner Index
										</div>
										<div style={{
											fontSize: "18px",
											color: "#10b981",
											fontWeight: 600,
											fontFamily: "monospace"
										}}>
											{luckyDraw.winnerIdxClear !== undefined ? luckyDraw.winnerIdxClear.toString() : "Not decrypted"}
										</div>
									</div>
									<div style={{
										backgroundColor: "#1a1a1a",
										padding: "16px",
										borderRadius: "8px",
										border: "1px solid #2a2a2a"
									}}>
										<div style={{
											fontSize: "12px",
											color: "#9ca3af",
											marginBottom: "6px"
										}}>
											Winner Address
										</div>
										<div style={{
											fontSize: "14px",
											color: "#10b981",
											fontWeight: 600,
											fontFamily: "monospace",
											wordBreak: "break-all"
										}}>
											{luckyDraw.winnerAddrClear ?? "Not decrypted"}
										</div>
									</div>
									<div style={{
										backgroundColor: "#1a1a1a",
										padding: "16px",
										borderRadius: "8px",
										border: "1px solid #2a2a2a"
									}}>
										<div style={{
											fontSize: "12px",
											color: "#9ca3af",
											marginBottom: "6px"
										}}>
											Winner Distance
										</div>
										<div style={{
											fontSize: "18px",
											color: "#10b981",
											fontWeight: 600,
											fontFamily: "monospace"
										}}>
											{luckyDraw.winnerDistClear !== undefined ? luckyDraw.winnerDistClear.toString() : "Not decrypted"}
										</div>
									</div>
								</div>
							</div>
						</div>
					</div>
				)}

				{/* Administration Panel */}
				{activePanel === "admin" && isOwner && (
					<div>
						<h2 style={{
							fontSize: "32px",
							fontWeight: 700,
							margin: "0 0 8px 0",
							color: "#ffffff"
						}}>
							Administration
						</h2>
						<p style={{
							fontSize: "16px",
							color: "#9ca3af",
							marginBottom: "32px"
						}}>
							Manage the lottery round and view participants.
						</p>

						{/* Round Status */}
						<div style={{
							backgroundColor: "#111111",
							border: "1px solid #1f1f1f",
							borderRadius: "12px",
							padding: "24px",
							marginBottom: "24px"
						}}>
							<div style={{
								display: "flex",
								justifyContent: "space-between",
								alignItems: "center"
							}}>
								<div>
									<div style={{
										fontSize: "14px",
										color: "#9ca3af",
										marginBottom: "4px"
									}}>
										Round Status
									</div>
									<div style={{
										fontSize: "18px",
										fontWeight: 600,
										color: luckyDraw.isOpen === true ? "#10b981" : luckyDraw.isOpen === false ? "#ef4444" : "#6b7280"
									}}>
										{luckyDraw.isOpen === true ? "Open - Accepting Entries" : luckyDraw.isOpen === false ? "Closed" : "Unknown"}
									</div>
								</div>
								<button
									onClick={async () => {
										await luckyDraw.fetchIsOpen();
									}}
									style={{
										padding: "8px 16px",
										backgroundColor: "#1a1a1a",
										color: "#ffffff",
										border: "1px solid #2a2a2a",
										borderRadius: "6px",
										fontSize: "12px",
										fontWeight: 500,
										cursor: "pointer"
									}}
								>
									Refresh Status
								</button>
							</div>
						</div>

						<div style={{
							backgroundColor: "#111111",
							border: "1px solid #1f1f1f",
							borderRadius: "12px",
							padding: "32px",
							marginBottom: "32px"
						}}>
							<h3 style={{
								fontSize: "20px",
								fontWeight: 600,
								margin: "0 0 20px 0",
								color: "#ffffff"
							}}>
								Admin Actions
							</h3>
							<div style={{
								display: "flex",
								flexDirection: "column",
								gap: "12px"
							}}>
								<button
									onClick={luckyDraw.resetRound}
									disabled={!luckyDraw.luckyDraw.address || !ethersSigner || luckyDraw.isOpen === true}
									style={{
										padding: "12px 20px",
										backgroundColor: !luckyDraw.luckyDraw.address || !ethersSigner || luckyDraw.isOpen === true ? "#1f1f1f" : "#10b981",
										color: "#ffffff",
										border: "none",
										borderRadius: "8px",
										fontSize: "14px",
										fontWeight: 600,
										cursor: !luckyDraw.luckyDraw.address || !ethersSigner || luckyDraw.isOpen === true ? "not-allowed" : "pointer",
										opacity: !luckyDraw.luckyDraw.address || !ethersSigner || luckyDraw.isOpen === true ? 0.5 : 1
									}}
								>
									Start New Round
								</button>
								<button
									onClick={luckyDraw.closeAndPickWinner}
									disabled={!luckyDraw.luckyDraw.address || !ethersSigner || luckyDraw.isOpen === false}
									style={{
										padding: "12px 20px",
										backgroundColor: !luckyDraw.luckyDraw.address || !ethersSigner || luckyDraw.isOpen === false ? "#1f1f1f" : "#8b5cf6",
										color: "#ffffff",
										border: "none",
										borderRadius: "8px",
										fontSize: "14px",
										fontWeight: 600,
										cursor: !luckyDraw.luckyDraw.address || !ethersSigner || luckyDraw.isOpen === false ? "not-allowed" : "pointer",
										opacity: !luckyDraw.luckyDraw.address || !ethersSigner || luckyDraw.isOpen === false ? 0.5 : 1
									}}
								>
									Close Round & Select Winner
								</button>
								<button
									onClick={luckyDraw.fetchParticipants}
									disabled={!luckyDraw.luckyDraw.address || !ethersReadonlyProvider}
									style={{
										padding: "12px 20px",
										backgroundColor: !luckyDraw.luckyDraw.address || !ethersReadonlyProvider ? "#1f1f1f" : "#ec4899",
										color: "#ffffff",
										border: "none",
										borderRadius: "8px",
										fontSize: "14px",
										fontWeight: 600,
										cursor: !luckyDraw.luckyDraw.address || !ethersReadonlyProvider ? "not-allowed" : "pointer",
										opacity: !luckyDraw.luckyDraw.address || !ethersReadonlyProvider ? 0.5 : 1
									}}
								>
									View Participants
								</button>
							</div>
						</div>

						{/* Participants List */}
						{luckyDraw.participantsCount !== undefined && (
							<div style={{
								backgroundColor: "#111111",
								border: "1px solid #1f1f1f",
								borderRadius: "12px",
								padding: "32px"
							}}>
								<h3 style={{
									fontSize: "24px",
									fontWeight: 600,
									margin: "0 0 24px 0",
									color: "#ffffff"
								}}>
									Participants ({luckyDraw.participantsCount})
								</h3>
								{luckyDraw.participants.length > 0 ? (
									<div style={{
										display: "grid",
										gridTemplateColumns: "repeat(auto-fill, minmax(300px, 1fr))",
										gap: "12px"
									}}>
										{luckyDraw.participants.map((addr, idx) => (
											<div
												key={idx}
												style={{
													backgroundColor: "#1a1a1a",
													padding: "16px",
													borderRadius: "8px",
													border: "1px solid #2a2a2a",
													fontFamily: "monospace",
													fontSize: "13px",
													color: "#e5e7eb",
													wordBreak: "break-all"
												}}
											>
												{addr}
											</div>
										))}
									</div>
								) : (
									<div style={{
										color: "#6b7280",
										fontSize: "16px",
										textAlign: "center",
										padding: "40px"
									}}>
										No participants have entered the lottery yet.
									</div>
								)}
							</div>
						)}
					</div>
				)}

				{/* Status Message */}
				{luckyDraw.message && (
					<div style={{
						position: "fixed",
						bottom: "24px",
						right: "24px",
						backgroundColor: "#1a1a1a",
						border: "1px solid #2a2a2a",
						borderRadius: "12px",
						padding: "20px 24px",
						maxWidth: "400px",
						boxShadow: "0 4px 6px rgba(0, 0, 0, 0.3)"
					}}>
						<div style={{
							fontSize: "14px",
							color: "#e5e7eb",
							lineHeight: "1.6"
						}}>
							{luckyDraw.message}
						</div>
					</div>
				)}
			</div>
		</div>
	);
}
