// The Pictophone wordmark. Every other letter is a drawing: a candle, a
// cactus, a balloon, a sun and a cyclops. The typed letters are outlines of
// Space Grotesk Bold, so no font has to load. The drawn letters are plain
// shapes that the two filters push around, and are drawn twice, to look
// sketched by hand. Black parts use currentColor.
export function Logo() {
  return (
    <svg className="logo" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Pictophone" viewBox="10 68 862 188">
    <g fill="currentColor">
    <path d="M27.8 205.9 18.6 101.3 61.7 97.6Q71.5 96.7 79.4 100Q87.3 103.3 92.2 110.1Q97.1 116.9 97.9 126.8L98.1 128.8Q99 138.6 95.2 146.2Q91.4 153.8 84.2 158.4Q77 163.1 67.5 163.9L44.2 165.9L47.5 204.2ZM42.6 148 64 146.1Q71 145.5 75 141.3Q79 137 78.4 130.3L78.3 128.8Q77.7 122.1 73 118.5Q68.3 115 61.3 115.7L39.9 117.5Z"/>
    <path d="M189.8 198.1Q179.1 197.4 170.6 192.3Q162.2 187.2 157.7 178.3Q153.2 169.4 154.1 157.3L154.2 155.2Q155 143.1 160.7 134.9Q166.4 126.7 175.5 122.8Q184.5 118.9 195.3 119.7Q205.9 120.4 213.3 124.7Q220.7 129 224.9 135.8Q229.2 142.7 230.1 151L211.6 153.6Q211.3 149.1 209.5 145.4Q207.6 141.6 204 139.3Q200.3 136.9 194.6 136.5Q188.9 136.1 184.2 138.2Q179.4 140.4 176.5 145.1Q173.5 149.8 173 156.8L172.9 158.3Q172.4 165.3 174.7 170.4Q177 175.4 181.4 178.2Q185.8 181 191.5 181.4Q200 182 204.7 177.9Q209.4 173.8 211.1 166.7L229.1 172.3Q226.6 180.1 221.4 186.3Q216.2 192.4 208.4 195.6Q200.5 198.9 189.8 198.1Z"/>
    <path d="M369.1 206Q358 206.8 348.9 202.9Q339.8 199 334.1 190.8Q328.4 182.7 327.6 170.7L327.4 168.3Q326.5 156.3 331 147.5Q335.5 138.6 344 133.5Q352.6 128.4 363.6 127.6Q374.7 126.8 383.8 130.7Q393 134.5 398.7 142.7Q404.4 150.9 405.2 162.9L405.4 165.3Q406.2 177.2 401.7 186.1Q397.2 195 388.7 200.1Q380.2 205.2 369.1 206ZM367.9 189.2Q376.6 188.6 381.9 182.6Q387.2 176.6 386.5 166.1L386.4 164.6Q385.6 154.2 379.6 148.9Q373.6 143.7 364.8 144.3Q356.1 144.9 350.8 151Q345.5 157 346.3 167.4L346.4 168.9Q347.1 179.4 353.2 184.6Q359.3 189.8 367.9 189.2Z"/>
    <path d="M510.4 193.7 519.6 89.1 538.4 90.8 534.9 130.4 537.6 130.6Q539 128.3 541.8 126.2Q544.5 124 548.9 122.8Q553.3 121.6 559.9 122.2Q568.6 122.9 574.7 127.5Q580.9 132 583.8 139.3Q586.8 146.5 586 155.8L582.1 200L563.3 198.4L567 155.6Q567.8 147.3 564 142.7Q560.3 138.2 552.7 137.5Q544 136.8 538.7 142.1Q533.4 147.4 532.5 157.7L529.2 195.4Z"/>
    <path d="M701.6 205.4 696.4 131.2 715 129.9 715.6 139.6 718.3 139.4Q719.8 135.4 724.5 131.5Q729.2 127.7 739.3 127Q747.9 126.4 754.7 129.9Q761.5 133.4 765.6 140.1Q769.7 146.8 770.3 156.1L773.4 200.4L754.6 201.7L751.6 158.9Q751 150.5 746.6 146.6Q742.2 142.7 734.5 143.2Q725.9 143.8 721.5 149.9Q717.1 156 717.8 166.4L720.4 204.1Z"/>
    </g>
    <defs>
    <filter id="logo-wobA" x="-10%" y="-20%" width="120%" height="140%"><feTurbulence type="fractalNoise" baseFrequency="0.022" numOctaves="2" seed="3" result="n"/><feDisplacementMap in="SourceGraphic" in2="n" scale="9" xChannelSelector="R" yChannelSelector="G"/></filter>
    <filter id="logo-wobB" x="-10%" y="-20%" width="120%" height="140%"><feTurbulence type="fractalNoise" baseFrequency="0.03" numOctaves="2" seed="11" result="n"/><feDisplacementMap in="SourceGraphic" in2="n" scale="8" xChannelSelector="G" yChannelSelector="R"/></filter>
    <pattern id="logo-hatchO" width="9" height="9" patternUnits="userSpaceOnUse" patternTransform="rotate(38)"><path d="M0 4.5 L9 4.5" stroke="#f0883e" strokeWidth="5" strokeLinecap="butt"/></pattern>
    <pattern id="logo-hatchG" width="9" height="9" patternUnits="userSpaceOnUse" patternTransform="rotate(-35)"><path d="M0 4.5 L9 4.5" stroke="#3f9b5f" strokeWidth="5.5" strokeLinecap="butt"/></pattern>
    <pattern id="logo-hatchP" width="9" height="9" patternUnits="userSpaceOnUse" patternTransform="rotate(40)"><path d="M0 4.5 L9 4.5" stroke="#e8669a" strokeWidth="5.5" strokeLinecap="butt"/></pattern>
    </defs>
    <g filter="url(#logo-wobA)">
    <g fill="none" stroke="currentColor" strokeWidth="7" strokeLinecap="round" strokeLinejoin="round">
    <g transform="translate(-23.0 0)">
    <g transform="rotate(3 150 160)">
    <path d="M137 132 L163 131 L164 200 L136 200 Z" fill="#ffffff"/>
    <path d="M138 142 q4 10 8 1 q5 14 9 2 q4 8 8 0" strokeWidth="5"/>
    <path d="M150 130 L150 116" strokeWidth="5"/>
    <path d="M150 78 C162 94 163 106 150 112 C137 106 138 94 150 78 Z" fill="url(#logo-hatchO)"/>
    </g>
    </g>
    <g transform="translate(-26.0 0)">
    <g transform="rotate(-2 305 150)">
    <path d="M295 146 L282 146 Q274 146 274 137 L274 124" strokeWidth="22"/>
    <path d="M315 152 L329 152 Q337 152 337 143 L337 114" strokeWidth="22"/>
    <path d="M291 200 L291 100 Q291 84 305 84 Q319 84 319 100 L319 200 Z" fill="url(#logo-hatchG)"/>
    <path d="M295 146 L282 146 Q274 146 274 137 L274 124" stroke="#3f9b5f" strokeWidth="10"/>
    <path d="M315 152 L329 152 Q337 152 337 143 L337 114" stroke="#3f9b5f" strokeWidth="10"/>
    <path d="M305 104 l0 7 M300 128 l0 7 M310 150 l0 7 M301 174 l0 7" strokeWidth="4"/>
    </g>
    </g>
    <g transform="translate(-31.0 0)">
    <path d="M453 191 q-9 13 -3 27 q6 14 -4 30" strokeWidth="5"/>
    <ellipse cx="492" cy="160" rx="36" ry="42" transform="rotate(55 492 160)" fill="url(#logo-hatchP)"/>
    <path d="M459 182 L449 186 L456 194 Z" fill="#e8669a" strokeWidth="5"/>
    <path d="M500 136 q14 2 18 14" stroke="#ffffff" strokeWidth="6"/>
    </g>
    <g transform="translate(-48.0 0)">
    <path d="M727.6 168.7 L736.5 170.0 M719.7 186.7 L724.4 190.4 M703.9 198.4 L707.2 206.8 M684.3 200.6 L683.4 206.5 M666.3 192.7 L660.7 199.7 M654.6 176.9 L649.0 179.1 M652.4 157.3 L643.5 156.0 M660.3 139.3 L655.6 135.6 M676.1 127.6 L672.8 119.2 M695.7 125.4 L696.6 119.5 M713.7 133.3 L719.3 126.3 M725.4 149.1 L731.0 146.9" stroke="#f0883e" strokeWidth="6"/>
    <circle cx="690" cy="163" r="31" fill="#f7c948"/>
    <path d="M661 153 L719 151" strokeWidth="4"/>
    <path d="M666 152 L687 151 Q688 168 677 168 Q666 168 666 152 Z M693 151 L714 150 Q715 167 704 167 Q693 167 693 151 Z" fill="currentColor" strokeWidth="4"/>
    <path d="M677 176 Q690 187 704 175" strokeWidth="5"/>
    </g>
    <g transform="translate(-63.0 0)">
    <path d="M872 118 L868 102 L884 112 Z M898 111 L912 100 L911 118 Z" fill="#3a5bd9" strokeWidth="5"/>
    <path d="M868 167 L926 166 A40 40 0 1 0 917 190 Z" fill="#3a5bd9"/>
    <path d="M890 167 l6 9 l6 -9 M905 167 l5 8 l5 -8" fill="#ffffff" strokeWidth="4"/>
    <circle cx="887" cy="143" r="16" fill="#ffffff" strokeWidth="5"/>
    <circle cx="892" cy="144" r="6.5" fill="currentColor" stroke="none"/>
    </g>
    </g>
    </g>
    <g filter="url(#logo-wobB)" opacity="0.75" transform="translate(1.5 -1)">
    <g fill="none" stroke="currentColor" strokeWidth="7" strokeLinecap="round" strokeLinejoin="round">
    <g transform="translate(-23.0 0)">
    <g transform="rotate(3 150 160)">
    <path d="M137 132 L163 131 L164 200 L136 200 Z"/>
    <path d="M138 142 q4 10 8 1 q5 14 9 2 q4 8 8 0" strokeWidth="5"/>
    <path d="M150 130 L150 116" strokeWidth="5"/>
    <path d="M150 78 C162 94 163 106 150 112 C137 106 138 94 150 78 Z"/>
    </g>
    </g>
    <g transform="translate(-26.0 0)">
    <g transform="rotate(-2 305 150)">
    <path d="M295 146 L282 146 Q274 146 274 137 L274 124" strokeWidth="22"/>
    <path d="M315 152 L329 152 Q337 152 337 143 L337 114" strokeWidth="22"/>
    <path d="M291 200 L291 100 Q291 84 305 84 Q319 84 319 100 L319 200 Z"/>
    <path d="M295 146 L282 146 Q274 146 274 137 L274 124" stroke="#3f9b5f" strokeWidth="10"/>
    <path d="M315 152 L329 152 Q337 152 337 143 L337 114" stroke="#3f9b5f" strokeWidth="10"/>
    <path d="M305 104 l0 7 M300 128 l0 7 M310 150 l0 7 M301 174 l0 7" strokeWidth="4"/>
    </g>
    </g>
    <g transform="translate(-31.0 0)">
    <path d="M453 191 q-9 13 -3 27 q6 14 -4 30" strokeWidth="5"/>
    <ellipse cx="492" cy="160" rx="36" ry="42" transform="rotate(55 492 160)"/>
    <path d="M459 182 L449 186 L456 194 Z" strokeWidth="5"/>
    <path d="M500 136 q14 2 18 14" stroke="#ffffff" strokeWidth="6"/>
    </g>
    <g transform="translate(-48.0 0)">
    <path d="M727.6 168.7 L736.5 170.0 M719.7 186.7 L724.4 190.4 M703.9 198.4 L707.2 206.8 M684.3 200.6 L683.4 206.5 M666.3 192.7 L660.7 199.7 M654.6 176.9 L649.0 179.1 M652.4 157.3 L643.5 156.0 M660.3 139.3 L655.6 135.6 M676.1 127.6 L672.8 119.2 M695.7 125.4 L696.6 119.5 M713.7 133.3 L719.3 126.3 M725.4 149.1 L731.0 146.9" stroke="#f0883e" strokeWidth="6"/>
    <circle cx="690" cy="163" r="31"/>
    <path d="M661 153 L719 151" strokeWidth="4"/>
    <path d="M666 152 L687 151 Q688 168 677 168 Q666 168 666 152 Z M693 151 L714 150 Q715 167 704 167 Q693 167 693 151 Z" strokeWidth="4"/>
    <path d="M677 176 Q690 187 704 175" strokeWidth="5"/>
    </g>
    <g transform="translate(-63.0 0)">
    <path d="M872 118 L868 102 L884 112 Z M898 111 L912 100 L911 118 Z" strokeWidth="5"/>
    <path d="M868 167 L926 166 A40 40 0 1 0 917 190 Z"/>
    <path d="M890 167 l6 9 l6 -9 M905 167 l5 8 l5 -8" strokeWidth="4"/>
    <circle cx="887" cy="143" r="16" strokeWidth="5"/>
    </g>
    </g>
    </g>
    </svg>
  );
}
