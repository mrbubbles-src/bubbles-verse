import { useId } from 'react';

import '@/app/dragon.css';

/** A small, hand-drawn night dragon. The shoulder, wrist, neck and tail
 * pivot separately so the downstroke lifts the body before a short glide.
 */
export function FlyingDragon({ onLand }: { onLand: () => void }) {
  const id = useId();
  return (
    <div
      className="dragon-flight"
      onAnimationEnd={(event) => {
        if (
          event.target === event.currentTarget &&
          event.animationName === 'fly-over-cologne'
        )
          onLand();
      }}>
      <svg
        viewBox="0 0 360 224"
        fill="none"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden
        focusable="false">
        <defs>
          <linearGradient id={id + '-scales'} x2="0" y2="1">
            <stop stopColor="#d2a4f5" />
            <stop offset=".33" stopColor="#8969bc" />
            <stop offset=".67" stopColor="#594489" />
            <stop offset="1" stopColor="#332b54" />
          </linearGradient>
          <linearGradient id={id + '-sail'} x1=".76" y1="0" x2=".28" y2="1">
            <stop stopColor="#ffc2a3" />
            <stop offset=".32" stopColor="#df91b0" />
            <stop offset=".73" stopColor="#945fa3" />
            <stop offset="1" stopColor="#473069" />
          </linearGradient>
          <linearGradient id={id + '-rim'}>
            <stop stopColor="#ffdeab" />
            <stop offset=".47" stopColor="#ffb5a3" />
            <stop offset="1" stopColor="#cca1ff" />
          </linearGradient>
        </defs>

        <g className="drake">
          {/* The farther wing and legs sit behind the spine. */}
          <g className="far-wing" stroke="#a88bd8" strokeWidth="1.8">
            <path
              fill="#554074"
              d="M123 128 111 68Q106 54 117 45L165 7 162 19Q198 13 227 31Q193 29 184 55Q162 49 151 75Q138 79 135 118Z"
            />
            <path d="M126 120 117 53 162 19M117 53Q148 40 184 55M117 53Q145 55 151 75" />
          </g>
          <path
            fill="#433362"
            stroke="#9e7bd1"
            d="M113 128 99 149 79 154 92 155 88 159 106 155 124 142ZM162 123 172 146 202 149 196 144 209 146 183 138 179 122Z"
          />

          <g className="dragon-tail">
            <path
              d="M176 111C218 90 256 168 311 136Q323 128 331 116C306 173 247 148 219 137Q196 129 179 136Z"
              fill={`url(#${id}-scales)`}
            />
            <path
              d="M185 110C226 97 268 163 313 134"
              stroke="#d7a8ef"
              strokeWidth="2.6"
            />
            <path
              d="M204 132C233 135 298 177 331 116"
              stroke="#ffa992"
              strokeWidth="2"
            />
            <path
              d="M319 131Q325 119 326 107L331 114 349 103 339 122 343 126Q329 124 319 131Z"
              fill={`url(#${id}-sail)`}
              stroke="#ffcaad"
              strokeWidth="1.6"
            />
          </g>

          {/* Chest, hindquarters, tucked feet and the warm edge of the belly. */}
          <path
            d="M83 117Q102 125 124 113Q151 101 186 112L207 127Q183 122 154 140Q126 157 102 139Z"
            fill={`url(#${id}-scales)`}
          />
          <path
            d="M92 124Q116 154 151 139L175 128Q149 148 128 149T92 124"
            fill={`url(#${id}-rim)`}
          />
          <path
            d="M168 119C149 124 158 145 185 144L206 157 225 154 216 152 225 148 209 150 193 135Q190 123 181 122"
            fill="#604883"
            stroke="#b48bd1"
            strokeWidth="1.7"
          />
          <path
            d="M187 144 206 157 225 154M204 153 212 153M125 131 115 147 130 158 119 165 120 161 107 164 116 156 104 147 111 134"
            fill="#604883"
            stroke="#d7a0ce"
            strokeWidth="1.7"
          />
          <g className="dragon-head">
            <path
              fill="#bb82b8"
              d="M55 91 91 79 80 97 102 94 93 109 113 107 108 126 78 120Z"
            />
            <path
              d="M37 99Q46 79 67 88Q77 90 85 102Q99 121 124 113L123 144C88 146 76 117 63 111Q54 107 43 114L21 115 12 106 14 99Z"
              fill={`url(#${id}-scales)`}
            />
            <path
              d="M14 106 25 111 44 109Q64 100 79 117T115 143Q93 142 76 124T45 114L22 118Z"
              fill={`url(#${id}-rim)`}
            />
            <path
              d="M42 92Q61 86 81 63Q77 81 61 96M52 96 87 85 70 102Z"
              fill="#976eae"
              stroke={`url(#${id}-rim)`}
              strokeWidth="2"
            />
            <path
              d="M34 97Q43 89 59 92M15 100 32 98"
              stroke="#fdd5bc"
              strokeWidth="2.4"
            />
            <path d="M34 99 50 96Q43 111 34 99Z" fill="#261d49" />
            <circle cx="41" cy="100" r="3.1" fill="#ffe4a0" />
            <path
              d="m18 103 3-1M21 109 38 107"
              stroke="#30274e"
              strokeWidth="2.4"
            />
          </g>

          <g className="near-wing" strokeLinejoin="round">
            <path
              d="M125 125Q131 85 169 53L189 49 172 119 147 129Z"
              fill={`url(#${id}-sail)`}
            />
            <g className="wing-tips">
              <path
                d="M140 123 170 53Q203 24 265 13L253 25Q297 32 310 81Q280 62 258 94Q237 78 210 109Q193 98 171 122Z"
                fill={`url(#${id}-sail)`}
                stroke="#7e538d"
                strokeWidth="2"
              />
              <path
                d="M171 54Q214 22 266 12L253 25Q295 30 310 81M176 53Q219 34 253 25"
                stroke={`url(#${id}-rim)`}
                strokeWidth="3"
              />
              <path
                d="M175 54Q239 44 258 94M175 54Q211 68 210 109M175 54Q163 86 171 122"
                stroke="#6b4c91"
                strokeWidth="3"
              />
              <path
                d="M177 52Q236 41 257 89M176 52Q210 65 212 103M174 51Q162 91 173 118"
                stroke="#ffccb3"
                strokeWidth="1.25"
              />
              <path
                d="M174 58Q211 61 239 77L213 82Q210 72 174 58M186 48Q259 27 293 56Q245 38 186 48"
                fill="#ffdaaf"
                opacity=".23"
              />
            </g>
            <path
              d="M125 129Q134 70 173 51L182 42 178 56Q159 63 145 120L137 128"
              fill={`url(#${id}-scales)`}
              stroke="#cda1f5"
              strokeWidth="2"
            />
            <path d="M126 119Q134 78 173 51" stroke="#ffcfaf" strokeWidth="3" />
          </g>
        </g>
      </svg>
    </div>
  );
}
