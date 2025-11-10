import "@fhevm/hardhat-plugin";
import "@nomicfoundation/hardhat-chai-matchers";
import "@nomicfoundation/hardhat-ethers";
import "@nomicfoundation/hardhat-verify";
import "@typechain/hardhat";
import "hardhat-deploy";
import "hardhat-gas-reporter";
import type { HardhatUserConfig } from "hardhat/config";

// Hardhat configuration for Encrypted Lucky Draw project

const MNEMONIC =
	process.env.MNEMONIC || "test test test test test test test test test test test junk";
const INFURA_API_KEY = process.env.INFURA_API_KEY || "zzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzz";
const ETHERSCAN_API_KEY = process.env.ETHERSCAN_API_KEY || "";
const SEPOLIA_RPC_URL = process.env.SEPOLIA_RPC_URL;

const config: HardhatUserConfig = {
	defaultNetwork: "localhost",
	namedAccounts: {
		deployer: 0
	},
	etherscan: {
		apiKey: {
			sepolia: ETHERSCAN_API_KEY
		}
	},
	gasReporter: {
		currency: "USD",
		enabled: !!process.env.REPORT_GAS
	},
	networks: {
		hardhat: {
			accounts: {
				mnemonic: MNEMONIC
			},
			chainId: 31337
		},
		localhost: {
			accounts: {
				mnemonic: MNEMONIC,
				path: "m/44'/60'/0'/0/",
				count: 10
			},
			chainId: 31337,
			url: "http://localhost:8545",
			saveDeployments: true
		},
		sepolia: {
			accounts: {
				mnemonic: MNEMONIC,
				path: "m/44'/60'/0'/0/",
				count: 10
			},
			chainId: 11155111,
			url: SEPOLIA_RPC_URL || `https://sepolia.infura.io/v3/${INFURA_API_KEY}`,
			saveDeployments: true
		}
	},
	paths: {
		artifacts: "./artifacts",
		cache: "./cache",
		sources: "./contracts",
		tests: "./test",
		deployments: "./deployments"
	},
	// hardhat-deploy configuration
	external: {
		contracts: [],
		deployments: {}
	},
	solidity: {
		version: "0.8.27",
		settings: {
			metadata: {
				bytecodeHash: "none"
			},
			optimizer: {
				enabled: true,
				runs: 800
			},
			evmVersion: "cancun"
		}
	},
	typechain: {
		outDir: "types",
		target: "ethers-v6"
	}
};

export default config;


