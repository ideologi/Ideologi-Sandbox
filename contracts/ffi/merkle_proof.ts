import MerkleTree from "merkletreejs";
import keccak256 from "keccak256";
import { Buffer } from "buffer";
import {ethers} from "ethers";

// Function to extract the leaves argument from command-line arguments
function getLeavesArg(): string[] {
  const leavesArgPrefix = "--leaves=";
  const arg = process.argv.find((arg) => arg.startsWith(leavesArgPrefix));
  if (!arg) {
    throw new Error("Leaves argument not provided.");
  }

  const jsonString = arg.slice(leavesArgPrefix.length);
  return JSON.parse(jsonString);
}

function getTargetLeaf():string {
const leavesArgPrefix = "--targetLeaf=";
const arg = process.argv.find((arg) => arg.startsWith(leavesArgPrefix));
if (!arg) {
  throw new Error("Leaves argument not provided.");
}

const jsonString = arg.slice(leavesArgPrefix.length);
return jsonString;
}

// Get the leaves from the command-line arguments and convert them to Buffers
const leaves = getLeavesArg().map((leaf) => Buffer.from(leaf, "hex"));

// Create a Merkle tree with the provided leaves
const tree = new MerkleTree(leaves, keccak256, { sort: true });

// Get the Merkle root
const root = tree.getHexRoot();

// Write the encoded result directly to stdout in hex
const proof = tree.getHexProof(getTargetLeaf())
const abiEncoder = new ethers.utils.AbiCoder();
const proofEncoded = abiEncoder.encode(["bytes32[]"], [proof]);
// fs.writeFileSync("proof.txt", JSON.stringify(proofEncoded));
console.log(proofEncoded);
