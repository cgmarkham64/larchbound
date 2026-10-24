<#-- Shared LarchBound chrome for the login theme.
     Mirrors src/components/layout/AuthLayout.tsx (+ Scenery.tsx) and src/components/ui/Wordmark.tsx —
     keep the SVGs and wordmark markup in step with those components. The wordmark's
     glyph L is a hand copy of src/components/ui/brandMark.geometry.ts. -->

<#macro header>
  <header class="auth-header">
  <svg
    xmlns="http://www.w3.org/2000/svg"
    viewBox="0 0 1440 220"
    preserveAspectRatio="xMidYMid slice"
    aria-hidden="true"
    class="auth-scene"
  >
    <defs>
      <linearGradient id="auth-sky" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" class="scene-sky-top" />
        <stop offset="100%" class="scene-sky-horizon" />
      </linearGradient>
      <linearGradient id="auth-alpenglow" x1="0" y1="0" x2="0" y2="1">
        <stop offset="30%" class="scene-glow" stop-opacity="0" />
        <stop offset="62%" class="scene-glow" stop-opacity="0.10" />
        <stop offset="100%" class="scene-glow" stop-opacity="0" />
      </linearGradient>
      <polygon
        id="auth-far-range"
        points="0,95 60,70 95,82 140,48 175,66 210,58 250,88 300,62 340,40 380,70 420,64 470,96 520,104
                560,98 600,112 640,106 690,116 740,108 790,114 840,102 880,108 930,92 970,70 1010,84
                1050,50 1085,36 1120,60 1160,52 1200,78 1250,58 1290,44 1330,72 1380,62 1440,80 1440,220 0,220"
      />
      <clipPath id="auth-snowline">
        <polygon
          points="0,0 1440,0 1440,77 1380,78 1330,69 1290,60 1250,55 1200,75 1160,68 1120,57 1085,52 1050,47
                  1010,81 970,86 930,89 880,105 840,99 790,111 740,105 690,113 640,103 600,109 560,95 520,101
                  470,93 420,80 380,67 340,56 300,59 250,85 210,74 175,63 140,64 95,79 60,86 0,92"
        />
      </clipPath>
    </defs>
    <rect width="1440" height="220" fill="url(#auth-sky)" />
    <rect width="1440" height="220" fill="url(#auth-alpenglow)" />
    <g id="auth-ranges">
      <use href="#auth-far-range" class="scene-far" />
      <use href="#auth-far-range" class="scene-snow" clip-path="url(#auth-snowline)" />
      <polygon
        class="scene-mid"
        points="0,130 50,112 90,124 130,100 170,118 220,106 270,128 320,110 370,122 420,104 470,126 530,118
                580,132 640,124 700,136 760,126 820,134 880,120 930,128 980,108 1030,122 1080,102 1130,118
                1180,106 1230,126 1280,110 1330,120 1380,104 1440,118 1440,220 0,220"
      />
      <polygon
        class="scene-near"
        points="0,170 80,160 160,166 240,154 320,162 400,150 480,160 560,152 640,162 720,156 800,164 880,152
                960,160 1040,150 1120,158 1200,148 1280,158 1360,150 1440,158 1440,220 0,220"
      />
      <path
        class="scene-larch-gold"
        d="M23,172 L28,156 L33,172 Z M54,168 L58,154 L62,168 Z M128,169 L132,156 L136,169 Z M208,163 L214,143 L220,163 Z
           M239,160 L246,136 L253,160 Z M382,157 L388,138 L394,157 Z M416,158 L420,143 L424,158 Z M544,158 L548,144 L552,158 Z
           M877,157 L884,135 L891,157 Z M1023,156 L1028,140 L1033,156 Z M1055,157 L1060,139 L1065,157 Z
           M1194,153 L1202,128 L1210,153 Z M1213,155 L1218,138 L1223,155 Z M1336,157 L1340,142 L1344,157 Z
           M1367,156 L1372,139 L1377,156 Z"
      />
      <path
        class="scene-larch-green"
        d="M37,170 L44,148 L51,170 Z M113,168 L118,150 L123,168 Z M226,160 L230,145 L234,160 Z M257,161 L262,145 L267,161 Z
           M348,162 L352,148 L356,162 Z M397,156 L404,133 L411,156 Z M561,158 L566,140 L571,158 Z M863,159 L868,142 L873,159 Z
           M896,159 L900,145 L904,159 Z M1037,155 L1044,133 L1051,155 Z M1072,159 L1076,146 L1080,159 Z
           M1180,155 L1186,136 L1192,155 Z M1230,157 L1234,143 L1238,157 Z M1350,155 L1356,134 L1362,155 Z
           M1408,160 L1412,146 L1416,160 Z"
      />
    </g>
    <polygon
      class="scene-ground"
      points="0,186 200,178 400,184 600,176 800,182 1000,174 1200,182 1440,176 1440,220 0,220"
    />
  </svg>
    <div class="auth-brand"><span class="auth-brand-text" role="img" aria-label="LarchBound"><svg class="wordmark-glyph" viewBox="0 0 41 50" aria-hidden="true"><defs><linearGradient id="lb-crown" x1="0" y1="0" x2="0" y2="37.5" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="#f0a030"/><stop offset="1" stop-color="#448860"/></linearGradient></defs><path d="M12.25,8 H21.75 V43 H34.5 V37.5 H40 V50 H8.5 V45.2 L12.25,43.9 Z" fill="#448860"/><g fill="url(#lb-crown)"><path d="M17,27.5 L33,37.5 L17,33.7 L1,37.5 Z"/><path d="M17,19.5 L30.5,29.5 L17,25.7 L3.5,29.5 Z"/><path d="M17,12 L28,22 L17,18.2 L6,22 Z"/><path d="M17,5.5 L25.5,15 L17,11.4 L8.5,15 Z"/><path d="M17,0 L23,8.5 L17,5.3 L11,8.5 Z"/></g></svg><span class="wordmark-larch">arch</span><span class="wordmark-bound">Bound</span></span></div>
  </header>
</#macro>

<#macro footer>
  <footer class="auth-footer">
  <svg
    xmlns="http://www.w3.org/2000/svg"
    viewBox="0 0 1440 146.667"
    preserveAspectRatio="xMidYMid slice"
    aria-hidden="true"
    class="auth-scene"
  >
    <defs>
      <linearGradient id="auth-lake" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" class="scene-lake-top" />
        <stop offset="100%" class="scene-lake-deep" />
      </linearGradient>
      <linearGradient id="auth-lake-fade" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" class="scene-lake-deep" stop-opacity="0" />
        <stop offset="100%" class="scene-lake-deep" stop-opacity="1" />
      </linearGradient>
      <clipPath id="auth-water">
        <rect y="34" width="1440" height="112.667" />
      </clipPath>
      <g id="auth-lake-shore">
        <polygon
          class="scene-near"
          points="0,30 60,24 120,28 200,18 260,24 330,20 420,27 520,22 600,28 700,24 800,29 900,21 980,26
                  1060,18 1140,25 1220,20 1300,26 1380,22 1440,27 1440,34 0,34"
        />
        <path
          class="scene-larch-gold"
          d="M68,27 L70,19 L72,27 Z M88,28 L90,21 L92,28 Z M196,20 L200,8 L204,20 Z M327,22 L330,13 L333,22 Z
             M520,24 L522,16 L524,24 Z M688,26 L690,19 L692,26 Z M887,24 L890,13 L893,24 Z M911,24 L914,14 L917,24 Z
             M1058,20 L1062,8 L1066,20 Z M1207,23 L1210,13 L1213,23 Z M1379,24 L1382,13 L1385,24 Z"
        />
        <path
          class="scene-larch-green"
          d="M77,27 L80,16 L83,27 Z M187,21 L190,11 L193,21 Z M210,21 L212,13 L214,21 Z M340,23 L342,16 L344,23 Z
             M507,24 L510,14 L513,24 Z M900,23 L902,15 L904,23 Z M1047,21 L1050,12 L1053,21 Z M1072,21 L1074,13 L1076,21 Z
             M1220,22 L1222,15 L1224,22 Z M1367,24 L1370,15 L1373,24 Z"
        />
      </g>
    </defs>

    <rect width="1440" height="146.667" class="scene-ground" />
    <rect y="34" width="1440" height="112.667" fill="url(#auth-lake)" />
    <g clip-path="url(#auth-water)" class="scene-reflection">
      <use href="#auth-ranges" transform="matrix(1 0 0 -0.5 0 121.5)" />
      <use href="#auth-lake-shore" transform="matrix(1 0 0 -1 0 68)" />
    </g>
    <rect y="34" width="1440" height="112.667" fill="url(#auth-lake-fade)" />

    <use href="#auth-lake-shore" />
    <path
      class="scene-shimmer"
      d="M180,46 H420 M760,44 H1010 M1180,50 H1330 M90,62 H240 M560,60 H860 M1020,70 H1200 M340,80 H520"
    />
  </svg>
  </footer>
</#macro>
