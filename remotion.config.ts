import { Config } from '@remotion/cli/config';

Config.setVideoImageFormat('png');
Config.setCodec('h264');
Config.setCrf(17);
Config.setX264Preset('medium');
// WebGL para las escenas en 3D (three.js) en Studio y en los comandos de la CLI
Config.setChromiumOpenGlRenderer('angle');
