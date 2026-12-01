'use strict';

// PanCode installs and removes PanWrite through its own hub, so this
// installer has no pancode target. The commands it names instead:
const PANCODE_HUB_GUIDANCE = [
  'Install:  pancode hub install plugin:panwrite && pancode hub install extension:panwrite',
  'From a checkout of PanStudio/panwrite:',
  '          pancode hub install ./pancode/plugin && pancode extensions install ./pancode/extension',
  'Remove an install made by @panstudio/panwrite 1.0.0:',
  '          npx --yes --package=@panstudio/panwrite@1.0.0 -- panwrite uninstall pancode'
].join('\n');

module.exports = { PANCODE_HUB_GUIDANCE };
