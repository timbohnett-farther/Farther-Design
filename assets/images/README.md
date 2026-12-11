# Farther image bank

196 brand-approved photographs exported from the Figma file **"2026 Image Bank"**
(page: Image-Library). Each image exists in two sizes:

- `library/<slug>.jpg` — web-ready, max edge 2400px, JPEG q82. Use these in designs.
- `thumbs/<slug>.jpg` — 360px-wide thumbnails for pickers/contact sheets.
- `manifest.json` — machine-readable index so any AI can match a photo to a report
  theme by meaning, not by filename:
  - `slug`, `category`, `w`, `h`, `outW`, `outH` — identity, category and dimensions.
  - `themes` — the photo's theme tags (authoritative; mirrors `library/image-rules.json`).
  - `useFor` — plain-English "use this photo for…" list derived from `themes`.
  - `people` — people level: `n` (no people), `d` (distant/hands, no readable face), `f` (people are the subject).
  - `blocked: true` + `reason` — watermarked comp; never ship.

Browse visually: open `../../image-library.html` (filter by category, click to copy a path).

## How to choose imagery (brand rules)

- Warm, natural light; never corporate stock-feeling. Aspirational but believable.
- Full-bleed behind hero moments and section covers; pair with the frosted-glass
  surface or a Charcoal protection layer for text.
- Abstract/light imagery suits dark "signal" slides; landscapes suit calm section
  breaks; people imagery carries marketing pages and client stories.
- A few files are watermarked comps kept for layout parity only — do NOT ship them:
  `stocksy-comp-watermarked-*`, `shutterstock-1937758900`, `shutterstock-offset-*`,
  `adobestock-547151154-preview`.

## Categories

### Advisors and work (51)

Advisor portraits (artful, not corporate head shots), client-advisor meetings, office and professional scenes, medical/professional verticals.

- `2b62f6988c5b45690946ca97e39fcbad.jpg` (1200×1500)
- `adobestock-100090992.jpg` (2400×1602)
- `adobestock-118993701.jpg` (2400×1600)
- `adobestock-127814705.jpg` (2400×1600)
- `adobestock-1280571210-1-2.jpg` (2400×1266)
- `adobestock-1427536812.jpg` (2400×1345)
- `adobestock-169442560.jpg` (2400×1600)
- `adobestock-1699890755.jpg` (2400×1600)
- `adobestock-1719468947-1.jpg` (2400×983)
- `adobestock-187641659.jpg` (2400×1602)
- `adobestock-228931204.jpg` (2400×1600)
- `adobestock-251395669.jpg` (2400×1602)
- `adobestock-254958011.jpg` (2400×1600)
- `adobestock-283017482.jpg` (2400×1600)
- `adobestock-299193276.jpg` (2400×1600)
- `adobestock-305810750.jpg` (2400×954)
- `adobestock-316506744.jpg` (2400×1600)
- `adobestock-324968363.jpg` (2400×1600)
- `adobestock-327292947.jpg` (2400×1494)
- `adobestock-338903738.jpg` (2400×1600)
- `adobestock-339684863.jpg` (2400×1600)
- `adobestock-345656831.jpg` (2400×1600)
- `adobestock-373532799.jpg` (2400×1587)
- `adobestock-424387426.jpg` (2400×1607)
- `adobestock-478175910.jpg` (2400×1600)
- `adobestock-491587700.jpg` (2400×1363)
- `adobestock-499716021.jpg` (2400×1681)
- `adobestock-517962042.jpg` (2400×1602)
- `adobestock-524381260.jpg` (2400×1611)
- `adobestock-536644334-v1.jpg` (2400×1597)
- `adobestock-537425829.jpg` (2400×1379)
- `adobestock-564900054.jpg` (2400×1470)
- `adobestock-595871954-1.jpg` (2400×1226)
- `adobestock-611601616.jpg` (2400×1613)
- `adobestock-657261759.jpg` (2400×1600)
- `adobestock-759496218.jpg` (2400×1622)
- `adobestock-789907502.jpg` (2400×1412)
- `adobestock-846421068.jpg` (2400×1266)
- `adobestock-950613298.jpg` (2400×1350)
- `adobestock-962201778.jpg` (2400×1601)
- `daria-pimkina-dj5hnhmtkh0-unsplash.jpg` (1600×2400)
- `eleanor-ray-img-8079.jpg` (2400×1600)
- `eleanor-ray-img-8146.jpg` (2400×1600)
- `jc-gellidon-uip163xcv6w-unsplash.jpg` (1600×2400)
- `olga-zhuravleva-a3mlea0jtoe-unsplash.jpg` (1800×2400)
- `razvan-chisu-ua-agenjmi4-unsplash.jpg` (2400×1600)
- `roberto-cortese-ejhjszkteeg-unsplash.jpg` (1600×2400)
- `shutterstock-offset-1872337492.jpg` (2250×1500)
- `shutterstock-offset-1872337492-2.jpg` (844×1500)
- `thisisengineering-txxifuqlbkq-unsplash.jpg` (2400×1601)
- `vitaly-gariev-ek9vjwunna4-unsplash.jpg` (2400×1350)

### Families and lifestyle (33)

Modern families, couples, multi-generation moments. Aspirational but believable: sailing, beaches, autumn walks, home life.

- `adobestock-112958734.jpg` (2400×1600)
- `adobestock-140240215.jpg` (2400×1501)
- `adobestock-1744170194.jpg` (2400×1345)
- `adobestock-199461269.jpg` (2400×1600)
- `adobestock-236853126.jpg` (2400×1597)
- `adobestock-298876340.jpg` (2400×1600)
- `adobestock-336279473.jpg` (2400×1601)
- `adobestock-350625023.jpg` (2400×1601)
- `adobestock-357310108.jpg` (2400×1600)
- `adobestock-364495860.jpg` (2400×1600)
- `adobestock-368816761.jpg` (2400×1350)
- `adobestock-368816761-3.jpg` (2400×1350)
- `adobestock-377077751.jpg` (2400×1600)
- `adobestock-379986381.jpg` (2400×936)
- `adobestock-449176950.jpg` (2400×1600)
- `adobestock-482608533.jpg` (2400×1600)
- `adobestock-484667707.jpg` (2400×1350)
- `adobestock-491800056.jpg` (2400×1601)
- `adobestock-493635171.jpg` (2400×1600)
- `adobestock-539970827.jpg` (1734×2400)
- `adobestock-581024359.jpg` (2400×1276)
- `adobestock-601367607.jpg` (2400×1532)
- `adobestock-624518636.jpg` (1600×2400)
- `adobestock-627883859.jpg` (2400×1600)
- `adobestock-866439969.jpg` (2400×1602)
- `adobestock-942117029.jpg` (2400×1580)
- `adobestock-967071464.jpg` (2400×1601)
- `bernard-hermant-nm5-ms5ea8i-unsplash-3.jpg` (987×1480)
- `melbin-jacob-r28l78gxgum-unsplash.jpg` (1625×2400)
- `stocksy-comp-watermarked-525767.jpg` (1000×1500)
- `stocksy-comp-watermarked-525767-2.jpg` (1000×1500)
- `stocksy-comp-watermarked-525767-3.jpg` (1000×1500)
- `xavier-mouton-photographie-mrwhskimbjk-unsplash.jpg` (2400×1600)

### Landscapes and nature (33)

Mountains, coastlines, forests, lakes, open water. Calm, warm natural light. Several bridge/path/journey motifs.

- `adobestock-105367535.jpg` (2400×1600)
- `adobestock-173509560.jpg` (2400×1518)
- `adobestock-178754018.jpg` (2400×1601)
- `adobestock-179253709.jpg` (2400×1600)
- `adobestock-238982981.jpg` (2400×800)
- `adobestock-23c80d7d-1c44-4441-938e-73aa9bf9922c.jpg` (1248×832)
- `adobestock-348842855.jpg` (2400×1600)
- `adobestock-391817070.jpg` (2400×1600)
- `adobestock-499042298.jpg` (2400×1600)
- `adobestock-585993195.jpg` (1920×2400)
- `adobestock-675010218.jpg` (2400×805)
- `bailey-zindel-nrqv-hbf10m-unsplash.jpg` (2400×1602)
- `bernard-hermant-nm5-ms5ea8i-unsplash-4.jpg` (1000×1500)
- `christian-joudrey-dud5d3lwc3c-unsplash.jpg` (2400×1674)
- `cody-hiscox-hp5acad1h0k-unsplash.jpg` (1800×2400)
- `danyu-wang-sr7-imyvt1q-unsplash.jpg` (2400×1350)
- `dave-hoefler-tfiklkxlz-c-unsplash.jpg` (1714×2400)
- `dave-hoefler-tfiklkxlz-c-unsplash-2.jpg` (770×1078)
- `ian-keefe-nbqhcktg-9y-unsplash.jpg` (1600×2400)
- `jakub-kriz-4r-tha3gsuy-unsplash.jpg` (1600×2400)
- `kitty-mogul-i5rs9vlrhgk-unsplash.jpg` (1799×2400)
- `lionello-delpiccolo-aqny0za7x0k-unsplash.jpg` (1920×1280)
- `luca-bravo-o453m2liufs-unsplash.jpg` (2400×1600)
- `luca-bravo-zajdgnxsmeg-unsplash.jpg` (2400×1600)
- `malcolm-mittendrin-rqduqkzxicw-unsplash.jpg` (1133×2400)
- `mar-bustos-arvfsi-32uk-unsplash.jpg` (2400×1245)
- `marcus-urbenz-gygdccyob-s-unsplash.jpg` (1920×1278)
- `martin-katler-5pwrgvwcesi-unsplash.jpg` (1350×2400)
- `mickey-o-neil-xl66l-msxu-unsplash.jpg` (2400×1800)
- `natalia-gusakova-zbxpj2sp8og-unsplash.jpg` (1920×1499)
- `nick-perez-duvq92-vcz4-unsplash.jpg` (2400×1800)
- `olga-stalska-qawryedlffy-unsplash.jpg` (2400×1600)
- `tim-swaan-eopewngf68w-unsplash.jpg` (2400×1600)

### Cities and architecture (13)

Skylines (NYC, SF, Chicago, Philadelphia), iconic bridges, modern buildings and interiors.

- `adobestock-1075392951.jpg` (2400×1345)
- `adobestock-114403292.jpg` (2400×1082)
- `adobestock-243218764.jpg` (2400×1600)
- `adobestock-249103309.jpg` (2400×1599)
- `adobestock-298185924.jpg` (2400×1350)
- `adobestock-32945104.jpg` (1594×2400)
- `adobestock-469621712.jpg` (2400×1600)
- `adobestock-607271541.jpg` (2400×1554)
- `adobestock-72094444.jpg` (2400×1714)
- `bernard-hermant-nm5-ms5ea8i-unsplash-2.jpg` (1000×1500)
- `kasper-rasmussen-ecrypq45-g-unsplash.jpg` (1920×2400)
- `pexels-photo-by-josh-hild.jpg` (1040×1300)
- `trevor-hayes-ia8fr0ryjde-unsplash.jpg` (1600×2400)

### Thematic and abstract (45)

Light trails, golden particles, textures, minimal sculpted-paper waves, conceptual journey images. Good full-bleed slide/section backgrounds.

- `adobestock-101479610.jpg` (2400×1600)
- `adobestock-1337908440.jpg` (2400×1559)
- `adobestock-635108861.jpg` (2400×1355)
- `adobestock-74337363.jpg` (2400×1412)
- `adobestock-88006141.jpg` (2400×1589)
- `adobestock-91501412.jpg` (2400×1440)
- `anchor-lee-ko1g3nera2o-unsplash.jpg` (1600×2400)
- `annie-spratt-769sjqea-2q-unsplash.jpg` (1606×2400)
- `artem-bryzgalov-r4qdm8id5wy-unsplash.jpg` (2400×1600)
- `bruno-thethe-nzrmbdhpur0-unsplash.jpg` (1600×2400)
- `christopher-burns-8kfcr12oeum-unsplash.jpg` (1920×1280)
- `christopher-burns-dzejyfcazia-unsplash.jpg` (1746×2400)
- `christopher-burns-kj2sanhg-hg-unsplash.jpg` (2400×1600)
- `chuttersnap-8nmjin195p0-unsplash.jpg` (2400×1602)
- `clyde-he-ye0uupzxsag-unsplash.jpg` (2400×1350)
- `derek-thomson-nqjyq3m-rva-unsplash.jpg` (2400×1600)
- `em-be-khoc-nhe-hnzoqy2ky0m-unsplash.jpg` (2400×1600)
- `erik-jan-leusink-uqn9kaptei4-unsplash.jpg` (2400×1600)
- `fam-ladder.jpg` (2400×1600)
- `gabriela-cenciarelli-fu01zbguwe0-unsplash.jpg` (1737×2400)
- `ion-fet-2ofqcrcaiuo-unsplash.jpg` (1920×1345)
- `jamie-fenn-pevg-cqrivo-unsplash.jpg` (2400×1350)
- `jean-philippe-delberghe-75xpheqbmva-unsplash.jpg` (1600×2400)
- `jeremy-perkins-ugnjypkphtu-unsplash.jpg` (2400×2207)
- `joshua-rodriguez-urpg9yqkxq4-unsplash.jpg` (1600×2400)
- `joshua-sortino-lqkhndzsf-8-unsplash.jpg` (1920×1282)
- `jussi-hellsten-oibdgngcnuc-unsplash.jpg` (1920×2400)
- `kyan-tijhuis-ojsq0cxj7sm-unsplash.jpg` (2400×2400)
- `leon-contreras-wu3pkvoimjk-unsplash-1.jpg` (1920×1278)
- `luke-besley-mdz-epiep3a-unsplash.jpg` (1600×2400)
- `osman-rana-g7vn8nadjo0-unsplash.jpg` (1920×1280)
- `pawel-czerwinski-2xllyrispco-unsplash.jpg` (1600×2400)
- `pawel-czerwinski-9-1doepprzq-unsplash.jpg` (1600×2400)
- `pawel-czerwinski-dsskotbnwim-unsplash.jpg` (1920×1280)
- `pawel-czerwinski-xhohlcdwyuk-unsplash.jpg` (1600×2400)
- `rene-bohmer-yeuvdkzwsz4-unsplash.jpg` (2400×1600)
- `ricardo-l-2bcehntw324-unsplash.jpg` (2400×1600)
- `roland-larsson-k9e4kxs6agq-unsplash.jpg` (1920×1371)
- `romain-dancre-qdg3k0mk1w8-unsplash.jpg` (1600×2400)
- `sean-sinclair-nxqtzt7ynsw-unsplash.jpg` (2400×1600)
- `steven-ramon-odbodeqvf2q-unsplash.jpg` (1800×2400)
- `superkitina-2wahuw8qdro-unsplash.jpg` (1600×2400)
- `umberto-fewhpo4vc9y-unsplash.jpg` (1594×2400)
- `yiran-yang-lo-pwir9u1k-unsplash.jpg` (1600×2400)
- `zak-7wbfshwqdlk-unsplash.jpg` (1600×2400)

### Still life and details (21)

Macro objects (fountain-pen nibs, compass, chess), bonsai, seasonal/holiday still lifes.

- `adobestock-547151154-preview.jpg` (1601×2400)
- `alex-vinogradov-gfxxwgwafkm-unsplash.jpg` (1800×2400)
- `anita-austvika-vy0fzhyqnpw-unsplash.jpg` (1600×2400)
- `annie-spratt-qcqo8zwe6ci-unsplash.jpg` (1726×2400)
- `chad-madden-sutffcahv-a-unsplash.jpg` (1920×1281)
- `corey-fields-ishdah3attc-unsplash-1.jpg` (1800×2400)
- `diego-ph-szyrezsj-fe-unsplash.jpg` (1920×2400)
- `erin-mckenna-kfbskhukfiq-unsplash.jpg` (1920×1920)
- `kari-shea-bc8kllu9vka-unsplash.jpg` (2400×1604)
- `kuaileqie-re-m-zbtd-tklc-unsplash.jpg` (2400×1594)
- `laura-nyhuis-sntgfk-hh2w-unsplash.jpg` (1600×2400)
- `maarten-van-den-heuvel-pc8ambi9uq-unsplash.jpg` (2400×1600)
- `mariana-rascao-s4goledakw4-unsplash.jpg` (1800×2400)
- `meghna-r-naf-gaslr0a-unsplash.jpg` (1600×2400)
- `mick-haupt-tjefy-vu7po-unsplash.jpg` (2400×1800)
- `muhammad-shaheer-2bk-gsqglgg-unsplash.jpg` (1800×2400)
- `shutterstock-1937758900.jpg` (987×1481)
- `taylor-heery-ysux9o1w1l8-unsplash.jpg` (1600×2400)
- `thomas-griggs-8ylzxjzqkjq-unsplash.jpg` (2400×1350)
- `worachat-sodsri-ncz-zgnbtae-unsplash.jpg` (2400×1600)
- `yanmin-yang-fmtpbmoxnzq-unsplash-1.jpg` (2400×2011)

## Provenance

Exported from the attached .fig (`2026 Image Bank.fig`); frame names preserved as slugs
(lowercased, `-1` suffixes trimmed). One image could not be exported: `IMG_6344---compressed`
(24MB source exceeds the 20MB transfer cap). `adobestock-368816761` appears once although
the Figma page contained two identical copies.
