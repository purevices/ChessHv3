# ChessHv3 for Lichess

Review finished Lichess games in the extension's game reviewer. You can import standard chess games by game link, game ID, or Lichess username. The extension does not run on Lichess game pages.

## Install and review a game

1. Download or clone this fork and extract it if you downloaded a ZIP.
2. In a Chromium-based browser, open the extensions page, enable **Developer mode**, and choose **Load unpacked**. Select the folder containing `manifest.json`.
3. Click the extension's toolbar button and choose **Open game review**. Select **Lichess** and paste a completed game's link, or search by game ID or username.
4. Select the game and start the review.

Run the Lichess import tests with `node --test analyze/lichess.test.mjs`.
