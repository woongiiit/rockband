# RockBand Art & UI Direction — Concept A ("힘 뺀 짠내 일상툰/1인개발 낙서풍")

- **Approved Reference Image:** `games/RockBand/Design/ConceptA-Ref.jpg`
- **User Direction:** "1안(시안 A)이 맞는 것 같다. 그래픽 콘셉 디자인에 전반적으로 힘을 좀 빼고 그린듯한 느낌을 주면 좋겠어."

## 1. Visual Style Rules (Must Match `ConceptA-Ref.jpg`)

- **Linework:** Thin-to-medium slightly wobbly black pen/mouse-drawn lines (NOT chunky 32-bit pixel art, NOT glossy mobile-game vector/anime polish).
- **Coloring:** Simple flat matte fills with minimal or zero shading/highlights — deliberately relaxed, effortless, "drawn by a solo indie dev in one evening" charm.
- **Character Proportions:** ~3.5 to 4 heads tall slim/slouched Korean college student proportions (like `ConceptA-Ref.jpg`), NOT 2-head chibi! Deadpan/tired/relatable expressions (dark eye circles, slightly blank stares, understated goofy charm).
- **Atmosphere Progression (Same Relaxed Style Throughout):**
  - **Ch.1 텅 빈 원룸 (`oneroom.png`):** Cracked pale yellow-beige wall, single outlet, plain window, rolled-up blanket, cardboard box with cup noodle, bare wood/linoleum floor.
  - **Ch.3 지하 합주실 (`room.png`):** Same effortless hand-drawn style — taped egg cartons, cheap fan, hand-drawn crooked lightning paper, tangled cables, faded rug.
  - **Venues (`street`, `club`, `hall`, `festival`, `stadium`):** Keep the **same relaxed, understated hand-drawn indie comic style** all the way to the World Rock Festival — the comedy comes from the huge festival scale rendered in the same deadpan, effortless indie-doodle drawing style!

## 2. Asset Replacement List (`games/RockBand/Web/art/`)

Replace all 22 PNGs in `games/RockBand/Web/art/` (keeping exact filenames & transparent backgrounds on characters/gear/icons):
1. **Backgrounds (opaque PNG, ~800x800 or 640x640):**
   - `oneroom.png`, `room.png`, `street.png`, `club.png`, `hall.png`, `festival.png`, `stadium.png`
2. **Band + Amp (transparent PNG, bottom-aligned):**
   - `jin.png` (회색 후드·트레이닝바지·다크서클 무표정 대학생 + 낡은 기타)
   - `yuna.png` (비니·오버핏 맨투맨·시큰둥한 눈빛 대학생 + 베이스)
   - `taeo.png` (민소매·엉뚱하게 신난 드러머 + 간소화된 손그림 드럼)
   - `ruby.png` (포니테일·진지하게 열창하는 보컬 + 마이크)
   - `sion.png` (선글라스·무심한 천재 키보디스트 + 키보드)
   - `amp.png` (투박한 손그림 앰프)
3. **Gear & UI Icons (transparent PNG, ~256x256):**
   - `guitar.png`, `pedal.png`, `mic.png`, `coin.png`, `heart.png`, `ticket.png`, `mission.png`, `pick.png`, `phones.png`

## 3. UI & Verification Checklist

- Keep the 6-tier progressive UI (`#game[data-tier="0..5"]`) and room gear props (`#props`), tuning Tier 0–1 to feel even more effortlessly minimal/flat to match `ConceptA-Ref.jpg`.
- Run all 5 tests from `games/RockBand/`:
  - `node --test Tests/economy.cjs`
  - `node --test Tests/update-phone.cjs`
  - `node --test Tests/patch.cjs`
  - `node Tests/play.cjs`
  - `node Tests/layout.cjs`
- Publish `v0.4.0` OTA patch via `node Tools/build-patch.cjs --version "0.4.0" --notes "힘 뺀 1인개발 일상툰 콘셉 아트 리뉴얼!" --out docs` and push to `https://github.com/woongiiit/rockband` (`main`).
