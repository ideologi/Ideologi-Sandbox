import MerkleTree from "merkletreejs";
import keccak256 from "keccak256";
import { Buffer } from "buffer";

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

// Get the leaves from the command-line arguments and convert them to Buffers
const leaves = getLeavesArg().map((leaf) => Buffer.from(leaf, "hex"));

// Create a Merkle tree with the provided leaves
const tree = new MerkleTree(leaves, keccak256, { sort: true });

// Get the Merkle root
const root = tree.getHexRoot();

// Write the encoded result directly to stdout in binary form
console.log(root);
