# Pac-Man 3D — Space Maze

Game Pac-Man 3D berbasis Three.js dengan maze antarbintang, ghost AI, power mode, skor, nyawa, suara, dan kontrol touch.

## Menjalankan game

```bash
npm install
npm start
```

Buka `http://localhost:8000`. Gunakan local server karena tekstur dan audio dimuat melalui HTTP; membuka `index.html` langsung dengan `file://` tidak disarankan.

Pac-Man default memakai model custom untuk keterbacaan di first-person dan overview. Untuk mencoba model Blender Pac-Man, buka `http://localhost:8000/?blenderPacman=1`.

## Kontrol

- **WASD / tombol panah:** bergerak dan memilih arah di persimpangan. Saat follow camera, input mengikuti arah kamera; saat overview, input mengikuti arah map.
- **P / Escape:** jeda atau lanjut.
- **R:** mulai ulang dari awal.
- **C:** beralih antara kamera follow di atas Pac-Man dan overview maze.
- **Enter / Space:** mulai atau main lagi.
- Tombol arah di layar tersedia untuk perangkat touch.

## Fitur

- 274 collectible (dot dan power pellet) yang semuanya dapat dijangkau.
- Empat ghost dengan chase AI dan frightened mode. Ghost yang sudah dimakan tetap hilang sampai reset nyawa atau restart.
- Collision grid yang mencegah actors menembus dinding dan terdeteksi saat saling menukar tile.
- Tiga nyawa, respawn, skor, win/lose state, pause, dan restart tanpa `alert` berulang.
- Kamera follow di atas Pac-Man dengan arah pandang mengikuti gerak, plus overview maze.
- Minimap canvas di pojok kiri bawah yang menampilkan posisi Pac-Man, ghost, dan dot secara live.
- Tekstur asli dikembalikan untuk background, dinding, dot, cherry/power pellet, lantai, dan planet.
- Renderer Three.js responsif dengan aset lokal, tanpa dependensi CDN.
- `Ghost.gltf` dipakai untuk ghost. Pac-Man default memakai model custom yang konsisten di first-person dan overview; `?blenderPacman=1` dapat digunakan untuk mencoba model Blender `Pacmannblend.obj`.
- Model Pac-Man default memiliki badan penuh, mata/pupil, mulut segitiga yang menunjuk ke arah gerak, dan animasi chomp yang terbaca dari kamera atas.
- UI arcade responsif serta touch controls.

## Verifikasi

```bash
npm run check
npm test
```

Tes gameplay ada di `tests/game.test.js`. Untuk browser smoke test, jalankan server terlebih dahulu (`npm start`), lalu:

```bash
npm run test:browser
```

Browser smoke test menggunakan Playwright dan memeriksa canvas, model Blender, tekstur, kredit author, start flow, pergerakan, toggle kamera, kontrol relatif first-person, minimap, dan runtime errors.

## Struktur dan konvensi

Pemisahan tanggung jawab: `core` untuk logika murni, `render` untuk Three.js, `ui` untuk DOM, `audio` untuk suara, dan `app` untuk komposisi/bootstrap. Class menggunakan PascalCase, konstanta UPPER_SNAKE_CASE, dan fungsi camelCase.

- `js/core/game.js`: logika grid, movement, AI, collision, scoring, dan state permainan (namespace `PacmanCore`, juga bisa dijalankan di Node).
- `js/render/scene.js`: scene Three.js, kamera follow/overview, tekstur, dan integrasi model Blender (namespace `PacmanRender`).
- `js/ui/hud.js`: HUD dan overlay (`PacmanUI`).
- `js/ui/minimap.js`: minimap canvas live di pojok kiri bawah.
- `js/audio/sound-manager.js`: pengelolaan audio (`PacmanAudio`).
- `js/app.js`: bootstrap, input, dan game loop.
- `models/`: aset Ghost glTF dan Pac-Man OBJ/MTL.
- `GLTFLoader.js`, `OBJLoader.js`, `MTLLoader.js`: loader lokal untuk aset model.
- `index.html` / `style.css`: layout dan visual UI.
- `tests/`: gameplay tests dan browser smoke test.

## Kredit

Proyek asli:

- 1772016 — Nicolavickh Yohanes
- 1772044 — Roy Parsaoran
- 1772046 — Ariyanto Sani
