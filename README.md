# Secret Scale

Live site: [https://peterkuo.github.io/secret-scale/](https://peterkuo.github.io/secret-scale/)

An offline, zero-ad, alcohol-free cooperative bluff-and-order party game played on a single phone (inspired by the spirit of 1–100 cooperative scale games).

## How to Play

1. **3-second setup**: Choose **3–10 players** (tap any nickname field to edit), pick **Standard** (1 secret card each) or **Double Card** (2 unique cards each for extra chaos), and choose from **5 curated packs (90 prompts total)** or paste custom prompts inside **?**.
2. **Pass-and-play secret deal**: Pass the phone around. Each player **holds to peek** at their unique `1–100` secret number(s). Release to hide immediately; switching tabs, minimizing, or blurring the window auto-locks the card.
3. **Shared prompt & ordering**: Reveal a shared prompt with clear `1` and `100` spectrum labels. Nobody may say their number out loud—describe clues, debate, and arrange cards from lowest (`1`) to highest (`100`) by dragging, tapping `▲▼`, or tapping two cards to swap. Forgot your number? Use the private hold-to-peek drawer.
4. **Sequential reveal & result card**: Tap cards one by one to reveal them with pitch-mapped WebAudio tones. If a card is lower than the previous card, a **BUST break line** highlights the drop with a warning tone. Clear every card in ascending order to trigger the multi-voice victory choir, then save a **PNG result card** or copy the text recap.

## Prompt Packs (90 curated bilingual prompts)

- **Camp Survival** (18)
- **Family Gatherings** (18)
- **Food & Snacks** (18)
- **Work Life** (18)
- **Kids & Wonder** (18)
- **Custom Prompts**: Paste one per line in `?` using `Prompt | 1-end | 100-end` (or just `Prompt`).

## Languages

- **Game UI & prompt packs**: Complete Traditional Chinese (`zh-TW`) and English (`en`), with automatic fallback to English for other locales during Beta.
- **System shell & help**: All 18 supported languages (`en`, `zh-TW`, `zh-CN`, `ja`, `ko`, `es`, `pt`, `fr`, `de`, `it`, `ru`, `tr`, `ar`, `hi`, `bn`, `id`, `vi`, `th`) plus localized public directory names.

## Offline Use, Privacy & Updates

- **100% offline & local**: Zero runtime CDN dependencies, zero accounts, zero uploads. Only language choice, sound toggle, player setup/nicknames, and custom prompts are stored in local browser storage.
- **Pure WebAudio synthesis**: All ticks, flips, bust warnings, and the victory choir are synthesized locally with no external audio files.
- **Updates**: Browser tabs check for a new version on open/reload. Installed Home Screen apps update only via **? → Check for updates and install**. Download a fixed standalone copy anytime with **Ctrl+S / ⌘S** or **? → Download offline HTML**.
- **Page views**: On the official site, [GoatCounter](https://www.goatcounter.com/help/privacy) counts online page visits under the fixed path `/secret-scale/`. URL parameters, fragments, player names, prompts, and game states are never sent. Local previews, offline launches, and downloaded HTML files skip counting.

## Version History

Open **? → Version history** while online to open or download earlier verified releases in isolated storage.

## Development

Requires Node.js 22.15+ (or 24+) and Git. Run from the project root:

```sh
node tools/icons.mjs
node tools/prepare-preview.mjs
node --test tools/verify.mjs
node tools/preview.mjs
```

Public directory listing: [TaiOne Web Apps](https://peterkuo.github.io/webApps/)

## Author & License

I write under the pen name TaiOne, which sounds like Taiwan. If these little tools make your day a bit easier, I hope they’ll bring Taiwan a little closer to your heart.

[MIT License](LICENSE) · [Handoff](docs/HANDOFF.md)
