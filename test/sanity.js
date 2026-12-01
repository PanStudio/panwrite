#!/usr/bin/env node
/**
 * Basic sanity check for npm package
 * Verifies structure without running install
 */

const fs = require('fs');
const path = require('path');

const root = path.join(__dirname, '..');
let failed = false;
let passed = 0;
let failedCount = 0;

console.log('=== Sanity Tests ===\n');

function check(condition, msg) {
  if (condition) {
    console.log(`\x1b[32m✓\x1b[0m ${msg}`);
    passed++;
  } else {
    console.log(`\x1b[31m✗\x1b[0m ${msg}`);
    failed = true;
    failedCount++;
  }
}

// Package structure
check(fs.existsSync(path.join(root, 'vendors/claude/commands')), 'vendors/claude/commands exists');
check(!fs.existsSync(path.join(root, 'core')), 'no v0.5 core tree is packaged');
check(fs.existsSync(path.join(root, 'LICENSE')), 'LICENSE exists');
check(!fs.existsSync(path.join(root, 'bin/install.js')), 'the npm installer is gone; PanCode installs PanWrite');

// Package.json fields
const pkg = require(path.join(root, 'package.json'));
check(pkg.name === '@panstudio/panwrite', 'package name is @panstudio/panwrite');
check(pkg.private === true && !pkg.bin && !pkg.files, 'the package is private development tooling with nothing to publish');
check(pkg.license === 'Apache-2.0', 'license is Apache-2.0');

// Commands exist
const commands = fs.readdirSync(path.join(root, 'vendors/claude/commands'));
check(commands.includes('help.md'), 'help.md command exists');
check(commands.includes('new-paper.md'), 'new-paper.md command exists');
check(commands.length >= 10, `${commands.length} commands found`);

// Canonical workflows exist
const workflows = fs.readdirSync(path.join(root, 'protocol/workflows'));
check(workflows.length >= 30, `${workflows.length} canonical workflows found`);

// Multi-runtime support
check(fs.existsSync(path.join(root, 'vendors/gemini')), 'vendors/gemini exists');
check(fs.existsSync(path.join(root, 'vendors/opencode')), 'vendors/opencode exists');

// Agents exist
const agents = fs.readdirSync(path.join(root, 'vendors/claude/agents'));
check(agents.length >= 10, `${agents.length} agents found`);

console.log(`\n=== Sanity Results: ${passed} passed, ${failedCount} failed ===\n`);

process.exit(failed ? 1 : 0);
