import type { DeployFunction } from "hardhat-deploy/types";
import type { HardhatRuntimeEnvironment } from "hardhat/types";

// Deployment script for EncryptedLuckyDraw contract
const func: DeployFunction = async function (hre: HardhatRuntimeEnvironment) {
	const { deployer } = await hre.getNamedAccounts();
	const { deploy } = hre.deployments;

	const deployed = await deploy("EncryptedLuckyDraw", {
		from: deployer,
		log: true,
		waitConfirmations: 1
	});

	console.log(`EncryptedLuckyDraw deployed at: ${deployed.address}`);
};

export default func;
func.id = "deploy_EncryptedLuckyDraw";
func.tags = ["EncryptedLuckyDraw"];


