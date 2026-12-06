import fs from "node:fs";
import path from "node:path";
import sharp from "sharp";

const outDir = path.join(process.cwd(), "public", "templates");
fs.mkdirSync(outDir, { recursive: true });

/* ------------------------------------------------------------------ */
/*  Both cards use the same 1200x1500 stage. The app overlays a 460px  */
/*  photo at x=600, y=390 (center) and stacks type in the space below. */
/* ------------------------------------------------------------------ */

const gold = `
<svg xmlns="http://www.w3.org/2000/svg" width="2400" height="3000" viewBox="0 0 1200 1500">
  <defs>
    <radialGradient id="goldGlow" cx="50%" cy="22%" r="72%">
      <stop offset="0" stop-color="#FFF3CE"/>
      <stop offset="0.52" stop-color="#FCF6E8" stop-opacity="0.6"/>
      <stop offset="1" stop-color="#FBF6EC" stop-opacity="0"/>
    </radialGradient>
    <radialGradient id="goldHalo" cx="50%" cy="50%" r="50%">
      <stop offset="0" stop-color="#F3D98D" stop-opacity="0.36"/>
      <stop offset="0.58" stop-color="#F3D98D" stop-opacity="0.14"/>
      <stop offset="1" stop-color="#F3D98D" stop-opacity="0"/>
    </radialGradient>
    <radialGradient id="goldCorner" cx="50%" cy="50%" r="50%">
      <stop offset="0" stop-color="#EBCB78" stop-opacity="0.26"/>
      <stop offset="1" stop-color="#EBCB78" stop-opacity="0"/>
    </radialGradient>
    <linearGradient id="goldStroke" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#EAD28C"/>
      <stop offset="0.22" stop-color="#B2831C"/>
      <stop offset="0.44" stop-color="#F5E3A7"/>
      <stop offset="0.62" stop-color="#C79A2E"/>
      <stop offset="0.82" stop-color="#F8EDC0"/>
      <stop offset="1" stop-color="#AD7D18"/>
    </linearGradient>
    <linearGradient id="goldAccent" x1="0" y1="1" x2="1" y2="0">
      <stop offset="0" stop-color="#B2831C"/>
      <stop offset="0.5" stop-color="#EFD892"/>
      <stop offset="1" stop-color="#9F7113"/>
    </linearGradient>
    <linearGradient id="goldShine" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#FFFDF6" stop-opacity="0.92"/>
      <stop offset="0.55" stop-color="#F8ECC9" stop-opacity="0.25"/>
      <stop offset="1" stop-color="#FFFDF6" stop-opacity="0.7"/>
    </linearGradient>
    <pattern id="goldGrain" width="26" height="26" patternUnits="userSpaceOnUse">
      <circle cx="3" cy="5" r="0.75" fill="#8A6418" opacity="0.055"/>
      <circle cx="16" cy="19" r="0.55" fill="#8A6418" opacity="0.04"/>
      <circle cx="22" cy="8" r="0.4" fill="#8A6418" opacity="0.035"/>
    </pattern>
  </defs>

  <rect width="1200" height="1500" fill="#FBF6EC"/>
  <rect width="1200" height="1500" fill="url(#goldGlow)"/>
  <rect width="1200" height="1500" fill="url(#goldGrain)"/>

  <!-- soft silk diagonals -->
  <path d="M-160 210 C 120 120 300 300 560 210 S 1040 60 1360 170 L1360 260 C 1040 140 790 310 540 300 S 120 240 -160 330 Z"
        fill="#E8CE8C" opacity="0.1"/>
  <path d="M-160 1260 C 140 1130 340 1300 640 1180 S 1110 1000 1360 1120 L1360 1210 C 1080 1090 840 1260 580 1320 S 120 1300 -160 1400 Z"
        fill="#D9B45B" opacity="0.08"/>

  <!-- light wash from the top-left and bottom-right -->
  <path d="M0 0 H 520 C 300 95 130 280 0 540 Z" fill="url(#goldShine)" opacity="0.55"/>
  <path d="M1200 1500 H 760 C 1000 1405 1110 1270 1200 1080 Z" fill="url(#goldShine)" opacity="0.32"/>

  <!-- corner arc suites -->
  <g fill="none" stroke="url(#goldStroke)">
    <circle cx="1236" cy="-58" r="238" stroke-width="1" opacity="0.18"/>
    <circle cx="1236" cy="-58" r="338" stroke-width="1" opacity="0.13"/>
    <circle cx="1236" cy="-58" r="438" stroke-width="1" opacity="0.08"/>
    <circle cx="-72" cy="1564" r="248" stroke-width="1" opacity="0.16"/>
    <circle cx="-72" cy="1564" r="348" stroke-width="1" opacity="0.11"/>
    <circle cx="-72" cy="1564" r="448" stroke-width="1" opacity="0.07"/>
    <circle cx="600" cy="1826" r="380" stroke-width="1" opacity="0.08"/>
    <circle cx="600" cy="1826" r="470" stroke-width="1" opacity="0.055"/>
  </g>

  <!-- halo behind the portrait -->
  <circle cx="600" cy="390" r="330" fill="url(#goldHalo)"/>
  <g fill="none" stroke="url(#goldStroke)">
    <circle cx="600" cy="390" r="244" stroke-width="1.2" opacity="0.46"/>
    <circle cx="600" cy="390" r="264" stroke-width="0.8" stroke-dasharray="1.5 9" opacity="0.5"/>
  </g>
  <g fill="#A97C1B" opacity="0.45">
    <circle cx="600" cy="126" r="2.4"/>
    <circle cx="600" cy="654" r="2.4"/>
    <circle cx="336" cy="390" r="2.4"/>
    <circle cx="864" cy="390" r="2.4"/>
  </g>

  <!-- small gold rays above the portrait -->
  <g stroke="url(#goldStroke)" stroke-width="1" opacity="0.35">
    <path d="M600 72 V 94"/>
    <path d="M540 80 L 549 101"/>
    <path d="M660 80 L 651 101"/>
    <path d="M495 105 L 510 121"/>
    <path d="M705 105 L 690 121"/>
  </g>

  <!-- confetti -->
  <g>
    <circle cx="123" cy="806" r="4.2" fill="#EA4335" opacity="0.55"/>
    <circle cx="1082" cy="336" r="4.6" fill="#4285F4" opacity="0.55"/>
    <circle cx="1032" cy="864" r="3.6" fill="#34A853" opacity="0.55"/>
    <circle cx="196" cy="1068" r="4" fill="#FBBC05" opacity="0.75"/>
    <circle cx="1104" cy="1214" r="3.4" fill="#EA4335" opacity="0.45"/>
    <circle cx="283" cy="178" r="3.4" fill="#4285F4" opacity="0.45"/>
  </g>
  <g fill="url(#goldAccent)">
    <path d="M160 320 C 165 337 168 340 185 345 C 168 350 165 353 160 370 C 155 353 152 350 135 345 C 152 340 155 337 160 320 Z" opacity="0.6"/>
    <path d="M1040 552 C 1044 565 1046 567 1059 571 C 1046 575 1044 577 1040 590 C 1036 577 1034 575 1021 571 C 1034 567 1036 565 1040 552 Z" opacity="0.5"/>
    <path d="M1016 1152 C 1021 1169 1024 1172 1041 1177 C 1024 1182 1021 1185 1016 1202 C 1011 1185 1008 1182 991 1177 C 1008 1172 1011 1169 1016 1152 Z" opacity="0.45"/>
    <path d="M192 1228 C 195 1238 197 1240 207 1243 C 197 1246 195 1248 192 1258 C 189 1248 187 1246 177 1243 C 187 1240 189 1238 192 1228 Z" opacity="0.4"/>
  </g>

  <!-- corner ornaments -->
  <g fill="none" stroke="url(#goldStroke)" stroke-width="1.3" opacity="0.72">
    <path d="M74 156 Q 74 74 156 74"/>
    <path d="M74 172 Q 74 91 172 92" opacity="0.5"/>
    <path d="M1126 74 Q 1126 74 1126 74" />
    <path d="M1044 74 Q 1126 74 1126 156"/>
    <path d="M1028 74 Q 1109 74 1108 172" opacity="0.5"/>
    <path d="M74 1344 Q 74 1426 156 1426"/>
    <path d="M74 1328 Q 74 1409 172 1408" opacity="0.5"/>
    <path d="M1044 1426 Q 1126 1426 1126 1344"/>
    <path d="M1028 1426 Q 1109 1426 1108 1328" opacity="0.5"/>
  </g>

  <!-- frame -->
  <rect x="34" y="34" width="1132" height="1432" rx="38" fill="none" stroke="url(#goldStroke)" stroke-width="2.6"/>
  <rect x="51" y="51" width="1098" height="1398" rx="27" fill="none" stroke="#B2831C" stroke-width="0.9" opacity="0.24"/>
</svg>
`;

const diamond = `
<svg xmlns="http://www.w3.org/2000/svg" width="2400" height="3000" viewBox="0 0 1200 1500">
  <defs>
    <linearGradient id="diaBg" x1="0.15" y1="0" x2="0.9" y2="1">
      <stop offset="0" stop-color="#07142E"/>
      <stop offset="0.5" stop-color="#0A1B3B"/>
      <stop offset="1" stop-color="#081228"/>
    </linearGradient>
    <radialGradient id="diaGlow" cx="50%" cy="20%" r="62%">
      <stop offset="0" stop-color="#2F6BFF" stop-opacity="0.42"/>
      <stop offset="0.5" stop-color="#1D4ED8" stop-opacity="0.16"/>
      <stop offset="1" stop-color="#07142E" stop-opacity="0"/>
    </radialGradient>
    <radialGradient id="diaViolet" cx="50%" cy="50%" r="50%">
      <stop offset="0" stop-color="#7C3AED" stop-opacity="0.24"/>
      <stop offset="1" stop-color="#7C3AED" stop-opacity="0"/>
    </radialGradient>
    <radialGradient id="diaHalo" cx="50%" cy="50%" r="50%">
      <stop offset="0" stop-color="#67E8F9" stop-opacity="0.2"/>
      <stop offset="0.6" stop-color="#60A5FA" stop-opacity="0.08"/>
      <stop offset="1" stop-color="#60A5FA" stop-opacity="0"/>
    </radialGradient>
    <linearGradient id="diaStroke" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#BAE6FD"/>
      <stop offset="0.28" stop-color="#818CF8"/>
      <stop offset="0.52" stop-color="#E0F2FE"/>
      <stop offset="0.74" stop-color="#38BDF8"/>
      <stop offset="1" stop-color="#A5B4FC"/>
    </linearGradient>
    <linearGradient id="shardTop" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#60A5FA" stop-opacity="0.12"/>
      <stop offset="1" stop-color="#60A5FA" stop-opacity="0"/>
    </linearGradient>
    <linearGradient id="shardSide" x1="1" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#A5B4FC" stop-opacity="0.12"/>
      <stop offset="1" stop-color="#A5B4FC" stop-opacity="0"/>
    </linearGradient>
    <linearGradient id="diaBeam" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#DBEAFE" stop-opacity="0.07"/>
      <stop offset="1" stop-color="#DBEAFE" stop-opacity="0"/>
    </linearGradient>
    <pattern id="diaGrain" width="30" height="30" patternUnits="userSpaceOnUse">
      <circle cx="4" cy="7" r="0.7" fill="#E0F2FE" opacity="0.07"/>
      <circle cx="18" cy="22" r="0.5" fill="#E0F2FE" opacity="0.05"/>
      <circle cx="25" cy="9" r="0.35" fill="#E0F2FE" opacity="0.06"/>
    </pattern>
    <pattern id="diaGrid" width="72" height="72" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
      <path d="M0 0 H72" fill="none" stroke="#93C5FD" stroke-width="0.6" opacity="0.045"/>
      <path d="M0 0 V72" fill="none" stroke="#93C5FD" stroke-width="0.6" opacity="0.03"/>
    </pattern>
  </defs>

  <rect width="1200" height="1500" fill="url(#diaBg)"/>
  <rect width="1200" height="1500" fill="url(#diaGrid)"/>
  <rect width="1200" height="1500" fill="url(#diaGlow)"/>
  <ellipse cx="1050" cy="1240" rx="480" ry="420" fill="url(#diaViolet)"/>
  <rect width="1200" height="1500" fill="url(#diaGrain)"/>

  <!-- light column -->
  <path d="M600 0 L 430 1500 H 770 Z" fill="url(#diaBeam)"/>

  <!-- faceted shards at the edges -->
  <g stroke="#93C5FD" stroke-width="0.9" fill="none" opacity="0.28">
    <path d="M-80 -40 L 352 -40 L 112 250 L -80 470 Z" fill="url(#shardTop)" stroke="none"/>
    <path d="M-80 -40 L 352 -40 L 112 250 L -80 470 Z"/>
    <path d="M112 250 L 352 -40"/>
    <path d="M112 250 L 112 -40" opacity="0.4"/>
    <path d="M-80 470 L 112 250 L 236 424" opacity="0.35"/>
  </g>
  <g stroke="#A5B4FC" stroke-width="0.9" fill="none" opacity="0.3">
    <path d="M1280 -20 L 1280 470 L 974 392 L 1076 96 Z" fill="url(#shardSide)" stroke="none"/>
    <path d="M1280 -20 L 1280 470 L 974 392 L 1076 96 Z"/>
    <path d="M1076 96 L 1280 150" opacity="0.5"/>
    <path d="M1076 96 L 974 392" opacity="0.5"/>
  </g>
  <g stroke="#7DD3FC" stroke-width="0.9" fill="none" opacity="0.24">
    <path d="M-60 1540 L 360 1540 L 168 1290 L -60 1140 Z" fill="url(#shardTop)" stroke="none"/>
    <path d="M-60 1540 L 360 1540 L 168 1290 L -60 1140 Z"/>
    <path d="M168 1290 L 360 1540" opacity="0.55"/>
    <path d="M168 1290 L 168 1540" opacity="0.4"/>
  </g>
  <g stroke="#818CF8" stroke-width="0.9" fill="none" opacity="0.24">
    <path d="M1280 1580 L 872 1580 L 1028 1320 L 1280 1200 Z" fill="url(#shardSide)" stroke="none"/>
    <path d="M1280 1580 L 872 1580 L 1028 1320 L 1280 1200 Z"/>
    <path d="M1028 1320 L 872 1580" opacity="0.5"/>
  </g>

  <!-- halo behind the portrait -->
  <circle cx="600" cy="390" r="350" fill="url(#diaHalo)"/>
  <g fill="none" stroke="url(#diaStroke)">
    <circle cx="600" cy="390" r="244" stroke-width="1.2" opacity="0.58"/>
    <circle cx="600" cy="390" r="264" stroke-width="0.8" stroke-dasharray="1.6 9" opacity="0.48"/>
  </g>
  <g fill="#BAE6FD" opacity="0.8">
    <path d="M600 120 L 604 132 L 616 136 L 604 140 L 600 152 L 596 140 L 584 136 L 596 132 Z"/>
    <path d="M600 628 L 603 638 L 613 641 L 603 644 L 600 654 L 597 644 L 587 641 L 597 638 Z" opacity="0.7"/>
    <circle cx="342" cy="390" r="2.2"/>
    <circle cx="858" cy="390" r="2.2"/>
  </g>

  <!-- stars -->
  <g fill="#E0F2FE">
    <circle cx="128" cy="270" r="1.8" opacity="0.65"/>
    <circle cx="1072" cy="654" r="1.6" opacity="0.55"/>
    <circle cx="188" cy="932" r="1.5" opacity="0.4"/>
    <circle cx="1118" cy="1112" r="1.8" opacity="0.52"/>
    <circle cx="928" cy="168" r="1.3" opacity="0.5"/>
    <circle cx="332" cy="1168" r="1.4" opacity="0.4"/>
    <circle cx="86" cy="660" r="1.2" opacity="0.35"/>
    <circle cx="962" cy="1352" r="1.5" opacity="0.4"/>
  </g>
  <g fill="#BAE6FD">
    <path d="M247 203 C 250 216 252 218 265 221 C 252 224 250 226 247 239 C 244 226 242 224 229 221 C 242 218 244 216 247 203 Z" opacity="0.65"/>
    <path d="M1088 846 C 1091 856 1093 858 1103 861 C 1093 864 1091 866 1088 876 C 1085 866 1083 864 1073 861 C 1083 858 1085 856 1088 846 Z" opacity="0.55"/>
    <path d="M942 1100 C 945 1112 947 1114 959 1117 C 947 1120 945 1122 942 1134 C 939 1122 937 1120 925 1117 C 937 1114 939 1112 942 1100 Z" opacity="0.4"/>
    <path d="M196 1290 C 199 1300 201 1302 211 1305 C 201 1308 199 1310 196 1320 C 193 1310 191 1308 181 1305 C 191 1302 193 1300 196 1290 Z" opacity="0.35"/>
  </g>
  <g>
    <circle cx="1056" cy="392" r="3.4" fill="#FBBC05" opacity="0.55"/>
    <circle cx="160" cy="752" r="3.2" fill="#EA4335" opacity="0.45"/>
    <circle cx="1036" cy="1038" r="3" fill="#34A853" opacity="0.45"/>
    <circle cx="248" cy="450" r="3" fill="#4285F4" opacity="0.5"/>
  </g>

  <!-- frame -->
  <rect x="34" y="34" width="1132" height="1432" rx="38" fill="none" stroke="url(#diaStroke)" stroke-width="2.6"/>
  <rect x="51" y="51" width="1098" height="1398" rx="27" fill="none" stroke="#DBEAFE" stroke-width="0.9" opacity="0.14"/>
  <g fill="none" stroke="url(#diaStroke)" stroke-width="1" opacity="0.4">
    <path d="M96 60 H 154"/>
    <path d="M1046 60 H 1104"/>
    <path d="M96 1440 H 154"/>
    <path d="M1046 1440 H 1104"/>
  </g>
</svg>
`;

async function render(name, svg) {
  const file = path.join(outDir, name);
  await sharp(Buffer.from(svg)).png({ compressionLevel: 9, adaptiveFiltering: true }).toFile(file);
  const stats = fs.statSync(file);
  console.log(`Created ${path.relative(process.cwd(), file)} (${(stats.size / 1024 / 1024).toFixed(2)} MB)`);
}

await render("gold-template.png", gold);
await render("diamond-template.png", diamond);
