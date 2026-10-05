#!/usr/bin/env node
'use strict';

const fs = require('node:fs');

const MIN_NEW_REPORT_HEIGHT_DP = 51.5;
const MIN_RETURN_HOME_HEIGHT_DP = 47.5;
const MIN_NAVIGATION_GAP_DP = 8;

function decodeXml(value) {
  return value.replace(/&(#x[0-9a-f]+|#\d+|amp|lt|gt|quot|apos);/gi, (match, entity) => {
    const lowerEntity = entity.toLowerCase();
    const namedEntities = {
      amp: '&',
      apos: "'",
      gt: '>',
      lt: '<',
      quot: '"',
    };

    if (Object.prototype.hasOwnProperty.call(namedEntities, lowerEntity)) {
      return namedEntities[lowerEntity];
    }

    const codePoint = lowerEntity.startsWith('#x')
      ? Number.parseInt(lowerEntity.slice(2), 16)
      : Number.parseInt(lowerEntity.slice(1), 10);
    if (!Number.isInteger(codePoint) || codePoint < 0 || codePoint > 0x10ffff) {
      return match;
    }
    if (codePoint >= 0xd800 && codePoint <= 0xdfff) {
      return match;
    }
    return String.fromCodePoint(codePoint);
  });
}

function parseAttributes(tag) {
  const attributes = {};
  const attributePattern = /([A-Za-z_:][A-Za-z0-9_.:-]*)\s*=\s*(?:"([^"]*)"|'([^']*)')/g;

  for (const match of tag.matchAll(attributePattern)) {
    attributes[match[1]] = decodeXml(match[2] ?? match[3]);
  }

  return attributes;
}

function parseUiAutomatorNodes(xml) {
  if (!/<hierarchy\b[^>]*>/.test(xml) || !/<\/hierarchy\s*>/.test(xml)) {
    throw new Error('input is not a complete UIAutomator hierarchy XML document');
  }

  const nodeTags = [...xml.matchAll(/<node\b[^>]*>/g)];
  if (nodeTags.length === 0) {
    throw new Error('UIAutomator hierarchy contains no node elements');
  }

  return nodeTags.map((match) => ({
    attributes: parseAttributes(match[0]),
  }));
}

function parseBounds(label, rawBounds) {
  const match = /^\[\s*(-?\d+)\s*,\s*(-?\d+)\s*\]\s*\[\s*(-?\d+)\s*,\s*(-?\d+)\s*\]$/.exec(rawBounds ?? '');
  if (!match) {
    throw new Error(`${label} button has missing or malformed bounds: ${JSON.stringify(rawBounds ?? '')}`);
  }

  const bounds = {
    left: Number(match[1]),
    top: Number(match[2]),
    right: Number(match[3]),
    bottom: Number(match[4]),
  };
  if (bounds.right < bounds.left || bounds.bottom < bounds.top) {
    throw new Error(`${label} button has inverted bounds: ${JSON.stringify(rawBounds)}`);
  }

  return bounds;
}

function findClickableButton(nodes, label) {
  const matches = nodes.filter(({ attributes }) => (
    attributes.clickable === 'true'
    && (attributes['content-desc'] === label || attributes.text === label)
  ));

  if (matches.length === 0) {
    throw new Error(`missing clickable button with exact content-desc or text ${JSON.stringify(label)}`);
  }
  if (matches.length > 1) {
    throw new Error(`ambiguous clickable buttons with exact content-desc or text ${JSON.stringify(label)} (${matches.length} matches)`);
  }

  return {
    label,
    bounds: parseBounds(label, matches[0].attributes.bounds),
  };
}

function formatBounds(bounds, pixelsPerDp) {
  const dp = (pixels) => (pixels / pixelsPerDp).toFixed(2);
  return `[${bounds.left},${bounds.top}][${bounds.right},${bounds.bottom}] px `
    + `([${dp(bounds.left)},${dp(bounds.top)}][${dp(bounds.right)},${dp(bounds.bottom)}] dp)`;
}

function checkAction(action, minimumHeightDp, navigationTopPx, pixelsPerDp) {
  const heightDp = (action.bounds.bottom - action.bounds.top) / pixelsPerDp;
  const navigationGapDp = (navigationTopPx - action.bounds.bottom) / pixelsPerDp;
  const fullyAboveNavigation = action.bounds.bottom <= navigationTopPx;

  console.log(
    `${action.label}: ${formatBounds(action.bounds, pixelsPerDp)}; `
      + `visible height ${heightDp.toFixed(2)} dp; `
      + `gap before Reports navigation ${navigationGapDp.toFixed(2)} dp.`,
  );

  const failures = [];
  if (heightDp < minimumHeightDp) {
    failures.push(`visible height ${heightDp.toFixed(2)} dp is below ${minimumHeightDp.toFixed(2)} dp`);
  }
  if (!fullyAboveNavigation) {
    failures.push(`bottom ${action.bounds.bottom} px is not above Reports navigation top ${navigationTopPx} px`);
  }
  if (navigationGapDp < MIN_NAVIGATION_GAP_DP) {
    failures.push(`gap ${navigationGapDp.toFixed(2)} dp is below ${MIN_NAVIGATION_GAP_DP} dp`);
  }

  return failures.map((failure) => `${action.label}: ${failure}`);
}

function main() {
  const [xmlPath, scaleArgument, ...extraArguments] = process.argv.slice(2);
  if (!xmlPath || scaleArgument === undefined || extraArguments.length > 0) {
    throw new Error('usage: node check-native-progress-fit.cjs <ui-automator.xml> <pixels-per-dp>');
  }

  const pixelsPerDp = Number(scaleArgument);
  if (!Number.isFinite(pixelsPerDp) || pixelsPerDp <= 0) {
    throw new Error(`pixels-per-dp must be a positive finite number, received ${JSON.stringify(scaleArgument)}`);
  }

  let xml;
  try {
    xml = fs.readFileSync(xmlPath, 'utf8');
  } catch (error) {
    throw new Error(`cannot read UIAutomator XML ${JSON.stringify(xmlPath)}: ${error.message}`);
  }

  const nodes = parseUiAutomatorNodes(xml);
  const newReport = findClickableButton(nodes, 'New report');
  const returnHome = findClickableButton(nodes, 'Return home');
  const reportsNavigation = findClickableButton(nodes, 'Reports');
  console.log(`Reports navigation: ${formatBounds(reportsNavigation.bounds, pixelsPerDp)}.`);

  const failures = [
    ...checkAction(newReport, MIN_NEW_REPORT_HEIGHT_DP, reportsNavigation.bounds.top, pixelsPerDp),
    ...checkAction(returnHome, MIN_RETURN_HOME_HEIGHT_DP, reportsNavigation.bounds.top, pixelsPerDp),
  ];

  if (failures.length > 0) {
    for (const failure of failures) {
      console.error(`FAIL: ${failure}`);
    }
    process.exitCode = 1;
    return;
  }

  console.log('PASS: both named Progress actions meet their height and navigation-clearance limits.');
}

try {
  main();
} catch (error) {
  console.error(`Native Progress fit check failed: ${error.message}`);
  process.exitCode = 1;
}
