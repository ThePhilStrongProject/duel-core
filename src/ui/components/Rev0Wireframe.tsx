/**
 * Wireframe of a 1970s computer installation for the Rev 0 hardware intro:
 * a tape drive, a processor cabinet with lamps and toggle switches, a
 * terminal and keyboard, and a line printer. Generated isometric geometry;
 * colours and motion come from app.css (.wireframe).
 */
export function Rev0Wireframe() {
  return (
    <svg
      className="wireframe"
      viewBox="-110 -345 470 615"
      role="img"
      aria-label="Wireframe drawing of a 1970s computer installation: a tall tape drive with two reels, a processor cabinet with a front panel of lamps and toggle switches, a terminal and keyboard on top, and a line printer feeding paper"
    >
      <defs>
        <radialGradient id="rev0-fade-g">
          <stop offset="0.45" stopColor="#fff" />
          <stop offset="1" stopColor="#000" />
        </radialGradient>
        <mask id="rev0-fade" maskUnits="userSpaceOnUse" x="-110" y="-345" width="470" height="615">
          <rect x="-110" y="-345" width="470" height="615" fill="url(#rev0-fade-g)" />
        </mask>
      </defs>
      <g mask="url(#rev0-fade)"><g className="floor" transform="matrix(22.5,13.0,-22.5,13.0,0.0,0.0)">
      <line x1="-3" y1="-3" x2="-3" y2="9" />
      <line x1="-2" y1="-3" x2="-2" y2="9" />
      <line x1="-1" y1="-3" x2="-1" y2="9" />
      <line x1="0" y1="-3" x2="0" y2="9" />
      <line x1="1" y1="-3" x2="1" y2="9" />
      <line x1="2" y1="-3" x2="2" y2="9" />
      <line x1="3" y1="-3" x2="3" y2="9" />
      <line x1="4" y1="-3" x2="4" y2="9" />
      <line x1="5" y1="-3" x2="5" y2="9" />
      <line x1="6" y1="-3" x2="6" y2="9" />
      <line x1="7" y1="-3" x2="7" y2="9" />
      <line x1="8" y1="-3" x2="8" y2="9" />
      <line x1="9" y1="-3" x2="9" y2="9" />
      <line x1="10" y1="-3" x2="10" y2="9" />
      <line x1="11" y1="-3" x2="11" y2="9" />
      <line x1="12" y1="-3" x2="12" y2="9" />
      <line x1="13" y1="-3" x2="13" y2="9" />
      <line x1="14" y1="-3" x2="14" y2="9" />
      <line x1="15" y1="-3" x2="15" y2="9" />
      <line x1="16" y1="-3" x2="16" y2="9" />
      <line x1="-3" y1="-3" x2="16" y2="-3" />
      <line x1="-3" y1="-2" x2="16" y2="-2" />
      <line x1="-3" y1="-1" x2="16" y2="-1" />
      <line x1="-3" y1="0" x2="16" y2="0" />
      <line x1="-3" y1="1" x2="16" y2="1" />
      <line x1="-3" y1="2" x2="16" y2="2" />
      <line x1="-3" y1="3" x2="16" y2="3" />
      <line x1="-3" y1="4" x2="16" y2="4" />
      <line x1="-3" y1="5" x2="16" y2="5" />
      <line x1="-3" y1="6" x2="16" y2="6" />
      <line x1="-3" y1="7" x2="16" y2="7" />
      <line x1="-3" y1="8" x2="16" y2="8" />
      <line x1="-3" y1="9" x2="16" y2="9" />
      </g></g>
      <polygon className="b draw" pathLength={1} points="0.0,-325.0 112.6,-260.0 22.5,-208.0 -90.1,-273.0" />
      <polygon className="b draw" pathLength={1} points="112.6,-260.0 22.5,-208.0 22.5,117.0 112.6,65.0" />
      <polygon className="b draw" pathLength={1} points="-90.1,-273.0 22.5,-208.0 22.5,117.0 -90.1,52.0" />
      <g className="d" transform="matrix(22.5,13.0,0,26.0,-90.1,52.0)">
      <rect x="0.3" y="-12.2" width="4.4" height="0.5" />
      <circle cx="1.35" cy="-9.1" r="1.15" />
      <circle className="dim" cx="1.35" cy="-9.1" r="0.82" />
      <circle cx="1.35" cy="-9.1" r="0.28" />
      <line x1="1.35" y1="-8.70" x2="1.35" y2="-8.35" />
      <line x1="1.00" y1="-9.30" x2="0.70" y2="-9.47" />
      <line x1="1.70" y1="-9.30" x2="2.00" y2="-9.47" />
      <circle cx="3.65" cy="-9.1" r="1.15" />
      <circle className="dim" cx="3.65" cy="-9.1" r="0.82" />
      <circle cx="3.65" cy="-9.1" r="0.28" />
      <line x1="3.65" y1="-8.70" x2="3.65" y2="-8.35" />
      <line x1="3.30" y1="-9.30" x2="3.00" y2="-9.47" />
      <line x1="4.00" y1="-9.30" x2="4.30" y2="-9.47" />
      <polyline points="0.55,-9.1 0.55,-7.1 1.6,-7.1 1.6,-5.1" />
      <polyline points="4.45,-9.1 4.45,-7.1 3.4,-7.1 3.4,-5.1" />
      <rect x="2.25" y="-7.5" width="0.5" height="0.5" />
      <rect x="0.6" y="-6.7" width="3.8" height="4.2" />
      <rect className="dim" x="1.2" y="-6.4" width="0.8" height="3.6" />
      <rect className="dim" x="3.0" y="-6.4" width="0.8" height="3.6" />
      <line className="dim" x1="1.2" y1="-4.1" x2="2.0" y2="-4.1" /><line className="dim" x1="3.0" y1="-4.9" x2="3.8" y2="-4.9" />
      <rect x="0.75" y="-1.7" width="0.6" height="0.45" />
      <rect x="1.70" y="-1.7" width="0.6" height="0.45" />
      <rect x="2.65" y="-1.7" width="0.6" height="0.45" />
      <rect x="3.60" y="-1.7" width="0.6" height="0.45" />
      <circle className="lamp" cx="4.2" cy="-1.45" r="0.12" />
      <line x1="0.3" y1="-0.6" x2="4.7" y2="-0.6" />
      </g>
      <polygon className="b draw" pathLength={1} points="112.6,-143.0 258.9,-58.5 168.9,-6.5 22.5,-91.0" />
      <polygon className="b draw" pathLength={1} points="258.9,-58.5 168.9,-6.5 168.9,201.5 258.9,149.5" />
      <polygon className="b draw" pathLength={1} points="22.5,-91.0 168.9,-6.5 168.9,201.5 22.5,117.0" />
      <g className="d" transform="matrix(22.5,13.0,0,26.0,-90.1,52.0)">
      <rect x="5.3" y="-7.7" width="5.9" height="3.6" />
      <text x="5.55" y="-7.05" fontSize="0.42">DUEL CORE  REV 0</text>
      <circle className="lamp on" cx="5.60" cy="-6.25" r="0.14" style={{ animationDelay: '0.85s' }} />
      <rect x="5.50" y="-5.45" width="0.2" height="0.55" />
      <line x1="5.60" y1="-5.18" x2="5.60" y2="-4.68" />
      <circle className="lamp on" cx="6.08" cy="-6.25" r="0.14" style={{ animationDelay: '0.25s' }} />
      <rect x="5.98" y="-5.45" width="0.2" height="0.55" />
      <line x1="6.08" y1="-5.18" x2="6.08" y2="-5.68" />
      <circle className="lamp" cx="6.56" cy="-6.25" r="0.14" />
      <rect x="6.46" y="-5.45" width="0.2" height="0.55" />
      <line x1="6.56" y1="-5.18" x2="6.56" y2="-4.68" />
      <line className="dim" x1="6.80" y1="-6.6" x2="6.80" y2="-4.6" />
      <circle className="lamp on" cx="7.05" cy="-6.25" r="0.14" style={{ animationDelay: '1.90s' }} />
      <rect x="6.95" y="-5.45" width="0.2" height="0.55" />
      <line x1="7.05" y1="-5.18" x2="7.05" y2="-4.68" />
      <circle className="lamp" cx="7.53" cy="-6.25" r="0.14" />
      <rect x="7.43" y="-5.45" width="0.2" height="0.55" />
      <line x1="7.53" y1="-5.18" x2="7.53" y2="-5.68" />
      <circle className="lamp on" cx="8.01" cy="-6.25" r="0.14" style={{ animationDelay: '1.95s' }} />
      <rect x="7.91" y="-5.45" width="0.2" height="0.55" />
      <line x1="8.01" y1="-5.18" x2="8.01" y2="-5.68" />
      <line className="dim" x1="8.25" y1="-6.6" x2="8.25" y2="-4.6" />
      <circle className="lamp on" cx="8.49" cy="-6.25" r="0.14" style={{ animationDelay: '1.72s' }} />
      <rect x="8.39" y="-5.45" width="0.2" height="0.55" />
      <line x1="8.49" y1="-5.18" x2="8.49" y2="-5.68" />
      <circle className="lamp" cx="8.97" cy="-6.25" r="0.14" />
      <rect x="8.87" y="-5.45" width="0.2" height="0.55" />
      <line x1="8.97" y1="-5.18" x2="8.97" y2="-5.68" />
      <circle className="lamp on" cx="9.45" cy="-6.25" r="0.14" style={{ animationDelay: '0.24s' }} />
      <rect x="9.35" y="-5.45" width="0.2" height="0.55" />
      <line x1="9.45" y1="-5.18" x2="9.45" y2="-5.68" />
      <line className="dim" x1="9.70" y1="-6.6" x2="9.70" y2="-4.6" />
      <circle className="lamp on" cx="9.94" cy="-6.25" r="0.14" style={{ animationDelay: '1.63s' }} />
      <rect x="9.84" y="-5.45" width="0.2" height="0.55" />
      <line x1="9.94" y1="-5.18" x2="9.94" y2="-5.68" />
      <circle className="lamp on" cx="10.42" cy="-6.25" r="0.14" style={{ animationDelay: '1.16s' }} />
      <rect x="10.32" y="-5.45" width="0.2" height="0.55" />
      <line x1="10.42" y1="-5.18" x2="10.42" y2="-4.68" />
      <circle className="lamp on" cx="10.90" cy="-6.25" r="0.14" style={{ animationDelay: '0.74s' }} />
      <rect x="10.80" y="-5.45" width="0.2" height="0.55" />
      <line x1="10.90" y1="-5.18" x2="10.90" y2="-4.68" />
      <line className="dim" x1="5.8" y1="-3.50" x2="10.7" y2="-3.50" />
      <line className="dim" x1="5.8" y1="-3.02" x2="10.7" y2="-3.02" />
      <line className="dim" x1="5.8" y1="-2.54" x2="10.7" y2="-2.54" />
      <line className="dim" x1="5.8" y1="-2.06" x2="10.7" y2="-2.06" />
      <line className="dim" x1="5.8" y1="-1.58" x2="10.7" y2="-1.58" />
      <line className="dim" x1="5.8" y1="-1.10" x2="10.7" y2="-1.10" />
      <line x1="5.3" y1="-0.6" x2="11.2" y2="-0.6" />
      </g>
      <polygon className="b draw" pathLength={1} points="132.8,-209.3 220.7,-158.6 164.4,-126.1 76.6,-176.8" />
      <polygon className="b draw" pathLength={1} points="220.7,-158.6 164.4,-126.1 164.4,-37.7 220.7,-70.2" />
      <polygon className="b draw" pathLength={1} points="76.6,-176.8 164.4,-126.1 164.4,-37.7 76.6,-88.4" />
      <g className="d" transform="matrix(22.5,13.0,0,26.0,-65.3,37.7)">
      <rect x="6.6" y="-11.1" width="3.2999999999999994" height="2.6500000000000004" rx="0.35" />
      <rect className="dim" x="6.8" y="-10.9" width="2.8999999999999995" height="2.2500000000000004" rx="0.25" />
      <line className="txt" x1="7.05" y1="-10.45" x2="8.65" y2="-10.45" />
      <line className="txt" x1="7.05" y1="-10.03" x2="9.45" y2="-10.03" />
      <line className="txt" x1="7.05" y1="-9.61" x2="8.15" y2="-9.61" />
      <line className="txt" x1="7.05" y1="-9.19" x2="9.05" y2="-9.19" />
      <rect className="cursor" x="7.05" y="-8.91" width="0.22" height="0.28" />
      </g>
      <polygon className="b draw" pathLength={1} points="75.4,-93.0 158.7,-44.9 138.5,-33.2 55.2,-81.2" />
      <polygon className="b draw" pathLength={1} points="158.7,-44.9 138.5,-33.2 138.5,-25.3 158.7,-37.1" />
      <polygon className="b draw" pathLength={1} points="55.2,-81.2 138.5,-33.2 138.5,-25.3 55.2,-73.4" />
      <g className="d" transform="matrix(22.5,13.0,-22.5,13.0,0.0,-215.8)">
      <rect className="key" x="6.60" y="3.17" width="0.22" height="0.18" />
      <rect className="key" x="6.91" y="3.17" width="0.22" height="0.18" />
      <rect className="key" x="7.22" y="3.17" width="0.22" height="0.18" />
      <rect className="key" x="7.53" y="3.17" width="0.22" height="0.18" />
      <rect className="key" x="7.84" y="3.17" width="0.22" height="0.18" />
      <rect className="key" x="8.15" y="3.17" width="0.22" height="0.18" />
      <rect className="key" x="8.46" y="3.17" width="0.22" height="0.18" />
      <rect className="key" x="8.77" y="3.17" width="0.22" height="0.18" />
      <rect className="key" x="9.08" y="3.17" width="0.22" height="0.18" />
      <rect className="key" x="9.39" y="3.17" width="0.22" height="0.18" />
      <rect className="key" x="9.70" y="3.17" width="0.22" height="0.18" />
      <rect className="key" x="6.60" y="3.43" width="0.22" height="0.18" />
      <rect className="key" x="6.91" y="3.43" width="0.22" height="0.18" />
      <rect className="key" x="7.22" y="3.43" width="0.22" height="0.18" />
      <rect className="key" x="7.53" y="3.43" width="0.22" height="0.18" />
      <rect className="key" x="7.84" y="3.43" width="0.22" height="0.18" />
      <rect className="key" x="8.15" y="3.43" width="0.22" height="0.18" />
      <rect className="key" x="8.46" y="3.43" width="0.22" height="0.18" />
      <rect className="key" x="8.77" y="3.43" width="0.22" height="0.18" />
      <rect className="key" x="9.08" y="3.43" width="0.22" height="0.18" />
      <rect className="key" x="9.39" y="3.43" width="0.22" height="0.18" />
      <rect className="key" x="9.70" y="3.43" width="0.22" height="0.18" />
      <rect className="key" x="6.60" y="3.69" width="0.22" height="0.18" />
      <rect className="key" x="6.91" y="3.69" width="0.22" height="0.18" />
      <rect className="key" x="7.22" y="3.69" width="0.22" height="0.18" />
      <rect className="key" x="7.53" y="3.69" width="0.22" height="0.18" />
      <rect className="key" x="7.84" y="3.69" width="0.22" height="0.18" />
      <rect className="key" x="8.15" y="3.69" width="0.22" height="0.18" />
      <rect className="key" x="8.46" y="3.69" width="0.22" height="0.18" />
      <rect className="key" x="8.77" y="3.69" width="0.22" height="0.18" />
      <rect className="key" x="9.08" y="3.69" width="0.22" height="0.18" />
      <rect className="key" x="9.39" y="3.69" width="0.22" height="0.18" />
      <rect className="key" x="9.70" y="3.69" width="0.22" height="0.18" />
      </g>
      <polygon className="b draw" pathLength={1} points="261.2,57.2 342.3,104.0 274.7,143.0 193.6,96.2" />
      <polygon className="b draw" pathLength={1} points="342.3,104.0 274.7,143.0 274.7,252.2 342.3,213.2" />
      <polygon className="b draw" pathLength={1} points="193.6,96.2 274.7,143.0 274.7,252.2 193.6,205.4" />
      <g className="d" transform="matrix(22.5,13.0,0,26.0,-36.0,20.8)">
      <rect x="12.7" y="-6.0" width="2.6" height="1.8" />
      <line className="dim" x1="12.7" y1="-5.60" x2="15.3" y2="-5.60" />
      <line className="dim" x1="12.7" y1="-5.20" x2="15.3" y2="-5.20" />
      <line className="dim" x1="12.7" y1="-4.80" x2="15.3" y2="-4.80" />
      <line className="dim" x1="12.7" y1="-4.40" x2="15.3" y2="-4.40" />
      <circle className="dim" cx="12.85" cy="-5.85" r="0.05" /><circle className="dim" cx="15.15" cy="-5.85" r="0.05" />
      <circle className="dim" cx="12.85" cy="-5.47" r="0.05" /><circle className="dim" cx="15.15" cy="-5.47" r="0.05" />
      <circle className="dim" cx="12.85" cy="-5.09" r="0.05" /><circle className="dim" cx="15.15" cy="-5.09" r="0.05" />
      <circle className="dim" cx="12.85" cy="-4.71" r="0.05" /><circle className="dim" cx="15.15" cy="-4.71" r="0.05" />
      <circle className="dim" cx="12.85" cy="-4.33" r="0.05" /><circle className="dim" cx="15.15" cy="-4.33" r="0.05" />
      </g>
      <polygon className="b draw" pathLength={1} points="238.7,70.2 319.7,117.0 274.7,143.0 193.6,96.2" />
      <polygon className="b draw" pathLength={1} points="319.7,117.0 274.7,143.0 274.7,169.0 319.7,143.0" />
      <polygon className="b draw" pathLength={1} points="193.6,96.2 274.7,143.0 274.7,169.0 193.6,122.2" />
      <g className="d" transform="matrix(22.5,13.0,0,26.0,-81.1,46.8)">
      <line x1="12.6" y1="-2.6" x2="15.4" y2="-2.6" />
      <rect x="12.70" y="-1.9" width="0.45" height="0.35" />
      <rect x="13.40" y="-1.9" width="0.45" height="0.35" />
      <rect x="14.10" y="-1.9" width="0.45" height="0.35" />
      <circle className="lamp on" cx="15.2" cy="-1.72" r="0.12" style={{ animationDelay: '0.7s' }} />
      <line x1="12.5" y1="-0.5" x2="15.5" y2="-0.5" />
      </g>
    </svg>
  );
}
