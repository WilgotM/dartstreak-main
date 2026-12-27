import { memo } from "react";

// The point is the local origin, so the same profile can land exactly on a
// simulated hit at any angle. The flight takes its colour from the player.
function DartProfile() {
  return (
    <g strokeLinejoin="round">
      <path d="M0 0 17-1.6 67-2v4L17 1.6Z" fill="#74777e" />
      <path d="M0 0 17-1.6 67-2V0Z" fill="#dbdfe3" />
      <path d="M161-3.5h31l54 2v3l-54 2h-31Z" fill="#52565d" />
      <path d="M162-3h30l54 1.7L190-1h-28Z" fill="#babec3" />
      <path d="M173-3v6m4-6v6m4-6v6" stroke="currentColor" strokeWidth="2" />
      <path
        d="M61-3 72-7h88l9 3v8l-9 3H72L61 3Z"
        fill="#85888c"
        stroke="#15171b"
      />
      <path d="M61 0 73-5.8h87l9 2.4L160-1H72Z" fill="#ebedef" />
      <path d="M62 2 72 3.8h88l8-1-8 3.5H72Z" fill="#404248" />
      {Array.from({ length: 15 }, (_, index) => (
        <path
          key={index}
          d={`M${76 + index * 5.5}-6.8v13.6`}
          stroke="#24262b"
          strokeWidth="2.6"
        />
      ))}
      <path d="M100-7v14m32-14v14" stroke="#15171b" strokeWidth="12" />
      <path
        d="M100-6.8V6.8m32-13.6V6.8"
        stroke="currentColor"
        strokeWidth="4"
      />
      <path d="M227 0 253-28Q261-36 273-32L307-18 292 0Z" fill="currentColor" />
      <path d="M227 0 253 28Q261 36 273 32L307 18 292 0Z" fill="currentColor" />
      <path
        d="M227 0 253 28Q261 36 273 32L307 18 292 0Z"
        fill="#15171b"
        opacity=".34"
      />
      <path d="M287-26 265 0l22 26-8 3-24-29 24-29Z" fill="#16181b" />
      <path d="M295-23 276 0l19 23-4 1-20-24 20-24Z" fill="#16181b" />
      <path d="M222 0 300-5 310 0 300 5Z" fill="#2c3036" />
      <path d="M222 0 300-5 310 0Z" fill="#767e83" />
      <path d="M235 0 303-.6" stroke="#d7dddf" strokeWidth=".8" />
    </g>
  );
}

export default memo(DartProfile);
