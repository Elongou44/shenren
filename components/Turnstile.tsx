"use client";
import { forwardRef, useImperativeHandle } from "react";

/** 人机验证已移除：保留兼容组件，不渲染任何内容。 */
export type TurnstileHandle = { getToken: () => string; reset: () => void };

const Turnstile = forwardRef<TurnstileHandle, { onToken?: (t: string) => void }>(
  function Turnstile(_props, ref) {
    useImperativeHandle(ref, () => ({ getToken: () => "", reset: () => {} }));
    return null;
  }
);
export default Turnstile;
