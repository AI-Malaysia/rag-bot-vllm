import React, { useEffect, useRef } from 'react';

const InfinityLoop = () => {
    const pathRef = useRef(null);
    const maskPath1Ref = useRef(null);
    const maskPath2Ref = useRef(null);

    useEffect(() => {
        const path = pathRef.current;
        const m1 = maskPath1Ref.current;
        const m2 = maskPath2Ref.current;

        if (!path || !m1 || !m2) return;

        // Get the precise length of the path for the animation loop
        const len = path.getTotalLength();

        // 1. Pass length to CSS for keyframes
        document.documentElement.style.setProperty('--pos-len', len + 'px');
        document.documentElement.style.setProperty('--neg-len', -len + 'px');

        // 2. Configure the Bean
        const beanLength = 250; // Length of the lighted segment
        // Gap must be exactly (Total - Bean) for a seamless loop
        const gapLength = len - beanLength;

        const dashArrayStr = `${beanLength} ${gapLength}`;

        // 3. Apply the calculated Dash Array
        m1.style.strokeDasharray = dashArrayStr;
        m2.style.strokeDasharray = dashArrayStr;

        // 4. Activate Animation Safely
        requestAnimationFrame(() => {
            requestAnimationFrame(() => {
                m1.classList.add('anim-active', 'anim-forward');
                m2.classList.add('anim-active', 'anim-reverse');
            });
        });

        // Cleanup function isn't strictly necessary for these one-time setups 
        // unless we want to remove the CSS variables, but they are relatively harmless.
    }, []);

    return (
        <div className="infinity-bg-wrapper">
            <div className="container">
                <svg viewBox="0 0 800 400">
                    <defs>
                        {/* Ultra-Round Infinity Path */}
                        <path id="infinityPath" ref={pathRef} d="
                            M 400, 200
                            C 250, 200 150, 380 50, 280
                            C -20, 210 -20, 190 50, 120
                            C 150, 20 250, 200 400, 200
                            C 550, 200 650, 20 750, 120
                            C 820, 190 820, 210 750, 280
                            C 650, 380 550, 200 400, 200
                            Z
                        " />

                        {/* Updated Neon Gradient */}
                        <linearGradient id="mainGradient" gradientUnits="userSpaceOnUse" x1="0" y1="200" x2="800" y2="200">
                            <stop offset="0%" stopColor="#ff00cc" />  {/* Hot Pink */}
                            <stop offset="50%" stopColor="#aa00ff" /> {/* Electric Violet */}
                            <stop offset="100%" stopColor="#00ddff" /> {/* Bright Cyan */}
                        </linearGradient>

                        {/* The Mask that creates the "Bean" effect */}
                        <mask id="beanMask">
                            {/* Black background hides everything */}
                            <rect width="100%" height="100%" fill="black" />

                            <g filter="url(#softBlur)">
                                {/* Forward Bean */}
                                <use href="#infinityPath" ref={maskPath1Ref} className="mask-bean mask-forward" />

                                {/* Reverse Bean (Opposite Direction) */}
                                <use href="#infinityPath" ref={maskPath2Ref} className="mask-bean mask-reverse" />
                            </g>
                        </mask>

                        <filter id="softBlur">
                            <feGaussianBlur stdDeviation="8" />
                        </filter>
                    </defs>

                    {/* 1. Faint Track (Optional Guide) */}
                    <use href="#infinityPath" className="track" />

                    {/* 2. The Glowing Beans & Ripples (Masked) */}
                    <g mask="url(#beanMask)">
                        <use href="#infinityPath" stroke="url(#mainGradient)" className="ripple-layer-3" />
                        <use href="#infinityPath" stroke="url(#mainGradient)" className="ripple-layer-2" />
                        <use href="#infinityPath" stroke="url(#mainGradient)" className="ripple-layer-1" />
                        {/* Core bright line */}
                        <use href="#infinityPath" stroke="url(#mainGradient)" className="core-bean-group" />
                    </g>
                </svg>
            </div>

            <style>{`
                .infinity-bg-wrapper {
                    position: fixed;
                    top: 0;
                    left: 0;
                    width: 100vw;
                    height: 100vh;
                    background-color: #000;
                    display: flex;
                    justify-content: center;
                    align-items: center;
                    z-index: -50; /* Ensure it stays behind everything */
                    overflow: hidden;
                }

                .container {
                    position: relative;
                    width: 100%;
                    max-width: 1200px; /* Limit width on large screens */
                    aspect-ratio: 2/1; /* Maintain approx ratio */
                    filter: drop-shadow(0 0 20px rgba(0,0,0,1));
                }

                svg {
                    width: 100%;
                    height: 100%;
                    overflow: visible;
                }

                .track {
                    fill: none;
                    stroke: #222;
                    stroke-width: 2px;
                    stroke-opacity: 0.2; 
                }

                .core-bean-group {
                    fill: none;
                    stroke-width: 4px; 
                    stroke-linecap: round;
                    filter: drop-shadow(0 0 5px white) drop-shadow(0 0 15px currentColor);
                }

                .ripple-layer-1 {
                    fill: none;
                    stroke-width: 18px;
                    stroke-opacity: 0.5;
                    stroke-linecap: round;
                }

                .ripple-layer-2 {
                    fill: none;
                    stroke-width: 36px;
                    stroke-opacity: 0.25;
                    stroke-linecap: round;
                }

                .ripple-layer-3 {
                    fill: none;
                    stroke-width: 60px;
                    stroke-opacity: 0.1;
                    stroke-linecap: round;
                }

                .mask-bean {
                    fill: none;
                    stroke: white;
                    stroke-width: 12px;
                    stroke-linecap: round;
                    stroke-dasharray: 0 100000; /* Hidden by default */
                    opacity: 0;
                    transition: opacity 0.5s ease-in;
                }

                .anim-active {
                    opacity: 1;
                }
                
                .anim-forward {
                    animation: moveForward 3s linear infinite;
                }

                .anim-reverse {
                    animation: moveReverse 3s linear infinite;
                }

                @keyframes moveForward {
                    to { stroke-dashoffset: var(--neg-len); }
                }

                @keyframes moveReverse {
                    to { stroke-dashoffset: var(--pos-len); }
                }
            `}</style>
        </div>
    );
};

export default InfinityLoop;
