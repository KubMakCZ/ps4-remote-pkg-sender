# PS4 Remote PKG Sender v2  

[Česká verze](README.cs.md)

[![ko-fi](https://img.shields.io/badge/Buy%20me%20a%20Shisha%20on-Ko--fi-red)](https://ko-fi.com/M4M082WK8)
[![os](https://img.shields.io/badge/platform-windows%20%7C%20macos%20%7C%20linux-lightgrey)](https://github.com/Gkiokan/ps4-remote-pkg-sender)
[![commits_since_release](https://img.shields.io/github/commits-since/gkiokan/ps4-remote-pkg-sender/v2.10.4)](https://github.com/Gkiokan/ps4-remote-pkg-sender/releases)
[![version](https://img.shields.io/github/package-json/v/gkiokan/ps4-remote-pkg-sender)](https://github.com/Gkiokan/ps4-remote-pkg-sender/releases)  
[![downloads](https://img.shields.io/github/downloads/gkiokan/ps4-remote-pkg-sender/total)](https://github.com/Gkiokan/ps4-remote-pkg-sender/releases)
[![last_commit](https://img.shields.io/github/last-commit/gkiokan/ps4-remote-pkg-sender)](https://github.com/Gkiokan/ps4-remote-pkg-sender)

This repository is a fork of [Gkiokan's PS4 Remote PKG Sender](https://github.com/Gkiokan/ps4-remote-pkg-sender), which was inspired by @irefuse and refactored the original project. Thanks to the original authors and contributors for their work.

The goal of this fork is to make the application easier and more reliable to use for remotely sending fPKG and homebrew PKG files to a PS4. We aim to continue work on the existing unfinished TODOs and identify further improvements. Unchecked items and the ideas below are plans, not completed features.

Based on Electron, Webpack, Vue, Express, Axios, Element-UI and Node.js, the application provides a graphical interface for macOS, Linux and Windows.

![PS4 Package Sender Main Application Windows](https://github.com/Gkiokan/ps4-remote-pkg-sender/blob/master/screenshot.jpg)

[![Full Changelog](https://img.shields.io/badge/Checkout%20-All%20Changelogs-yellow)](Changelog.md)

[![Troubleshooting Guide](https://img.shields.io/badge/Checkout%20-Troubleshooting%20Guide-brightgreen)](Troubleshoot.md)

## Progress in this fork

- Updated the build dependencies, verified compilation with Node.js 22, and verified clean installation and a Windows build with Node.js 26.
- Updated Express within version 4 and added local tests for the heartbeat and ranged PKG downloads.
- Updated Axios to version 1 while preserving the PS4 API's JSON request format, with local tests for responses and errors.
- Preserved HTTP error details from PS4 requests instead of replacing some failures with an unrelated internal error.
- Routed Vuex storage access through the main Electron process to reduce simultaneous writes to `vuex.json` during startup.
- Added local tests for PS4 queue selection, completion and installation request errors. Incomplete transfers no longer finish solely because the reported remaining time is zero or progress rounds to 100%; invalid progress is logged.
- Queue entries and installed files are identified by their path or URL rather than their name.
- The built-in server gives local files stable, distinct URLs based on their paths, including files with the same name. Queued local files use the current server URL.
- **Before upgrading:** finish active transfers. Old built-in server URLs are blocked to prevent serving the wrong file. Saved local or dragged queue entries are updated when their files are available; manually entered links must be replaced. Tasks started with old URLs must be removed and re-added rather than resumed.
- One user test on a physical PS4 installed and launched a game without the earlier startup error; broader testing and further dependency upgrades are still pending.

## New features in v2.*
The refactored Version provides a better GUI and technicall more ordered features.  
- [x] Configure your server with your base path  
- [x] Prepare Custom Server Configuration (build-in express, apache, nginx, custom, ...)  
- [x] Controll the Server application by click and have it running in the background  
- [x] Closing windows doesn't stop the Server but stops if you quit the application.   
- [x] Show a list of all Server side listed PKG's  
- [x] Miscs download link to flatZ PS4 Remote Package Installer homebrew  
- [x] Extended Menu and Tray Icon  
- [x] Separate Server Window (Logs, Server Routes, Controls)  
- [x] Separate PS4 API Logs Window  
- [x] Catch any possible Error on Request or Response with the RPI on your PS4  
- [x] Scan base path (deep scan support) directory for fPKG's and serve them with the server  
- [x] Search for titles through your found files    
- [x] Add Served files to your Queue and install them on your PS4  
- [x] Processing Center reflects any status changes in your server list, too     
- [x] Set custom timeout and update interval with a slider  
- [x] Added Seperate Changelog file and Troubleshooting Guide
- [x] Add a FAQ and Troubleshooting Area  
- [x] Configuration values for timeout and heartbeat  
- [x] Implement HB Store and direct install fPKG's  
- [x] Queue Scanner (start next file in the queue after one is finished)  
- [x] Scroll To Top  
- [x] Auto update checker for latest release version 
- [x] Bulk Action for adding to Queue

## ToDo's for the future (Comming into v2.10+)
- [x] Drag & Drop files and folders 
- [x] RPSV2 API Service for dynamic configurations
- [x] Add PS5 Support (v2.10.4)
- [x] Add Queue Scanner Bulk Request Support for PS5  (v2.10.4)
- [x] SFO Header Reader Implementation (WIP v2.11+)
- [x] Preview Game title covers   (WIP v2.11+)
- [x] Read CUSA from file hex values instead of title  (WIP v2.11+)
- [x] Install via GoldHEN embedded RPI (WIP v2.11+)
- [ ] Context Menu on Processing Center  
- [ ] Group PKG's by TitleID and Type (Base, Update, DLC)  
- [ ] One click to install all Group based PKG (send all PKGs from TitleID X)  
- [ ] Add Translations though RPSV2 API
- [ ] Search your PS4 automatically in the current network  
- [ ] Implement Auto-updater  
- [ ] Import / Export Configuration  
- [ ] Serve as global Server Host and provide Server Files over Internet   
- [ ] Show files from Hosts / Users
- [ ] Save PS4 (local, wlan, wan, internet) and make them chooseable  
- [ ] Chrome Extension for external usage  
- [ ] GoldHen Cheats Manager  
- [ ] Integrated FTP Client  

## Further ideas for this fork

These are proposals to investigate, not completed features:

- [ ] Check the selected file, console address and server connectivity before starting an installation.
- [ ] Provide clearer connection and installation errors with practical troubleshooting suggestions.
- [ ] Make queue progress, current status and failed items easier to understand.
- [ ] Investigate safe retry and recovery options after an interrupted transfer or installation.
- [ ] Improve accessibility and make configuration easier for first-time users.
- [ ] Add automated tests for server routes, queue handling and common error scenarios.
- [ ] Review network exposure and provide clear guidance before enabling access outside the local network.

## Development

The development build has been verified on Windows with Node.js 22 and 26. Install dependencies and start the development environment with:

```bash
npm ci
npm run watch
```

Run `npm test` to check the server routes, queue behavior, storage and simulated PS4 requests locally. Run `npm run webpack` to compile the application, or `npm run build` to create an unpacked build in `release/`.
The development console may report `Invalid header: Does not start with Cr24` while installing a developer-tools extension.
The existing Sass integration also emits deprecation warnings; updating it requires a later build-tool migration.

## How To  
So there you have it. How can you use it?  

### on PS4
1.) Start HEN v1.8+ / latest GoldHEN  
2.) Start flatZ Remote Package Installer  

### on PC  
1.) Start PS4 Package Sender V2   
2.) Switch to Config and select your Networkinterface (IP Adress)  
    2.1) Choose a Server Port if necessary and apply or restart the server  
3.) Choose your base path where your files are settled  
4.) Switch to Server and add your files to the queue (Processing Center)  
5.) Start your install process with any of your files.  

## Troubleshooting  
Your PS4 and PC have to be on the same Network.  
If you have connection issues, check your Router or Firewall.  
If you get timeout, RPI is not running on your PS4 or PS4 IP Adress is wrong or timeout to low.   
If you get Playstation not available error, check RPI on PS4 and restart it.  
If you get the White Screen of Dead, use the unpacked version.  
If you think there is an issue, please report it.  
[Checkout the full Troubleshooting Guide](Troubleshoot.md)

## Credits
Thanks to flatz, Specter, xvortex, and all initial developers for their efford on the scene.  
Thanks to my primary testers CyB1K, mtnjustme, Masamune3210, hypermist.  
Thanks to Sam Daniel for the first full fledged Tutorial on windows and mac.  
Thanks to the awesome community and everyone else on their feedback that I am missing here.  
Mega thanks to my wife having patience while I develop this awesome tool.  

## Support  
If you want to Support me and my development, you can do this here.  
That high quality application development is done in my free time and takes much effort.  
There are so many nice features that are on my todo (black)-list that are not done yet.  
I'd like to invest more time into this Tool and provide you one of the best Tools ever.  

[![ko-fi](https://ko-fi.com/img/githubbutton_sm.svg)](https://ko-fi.com/M4M082WK8)

## Disclaimer
This tool is a Proof of Concept (PoC) on my skills and also part of educational process.  
The PS4 name and PS Logo are trademarks of their respective owners.  
Exclusive approval request to Sony has been made. Until then the fair-use rule comes into effect.   
If there is any law issue, please report that to me directly, I will take immediately action.  

Made with passion and love.  :heart:
