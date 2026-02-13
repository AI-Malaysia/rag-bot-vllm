import React, { useEffect, useRef } from 'react';
import * as THREE from 'three';

const Background3D = () => {
    const mountRef = useRef(null);

    useEffect(() => {
        if (!mountRef.current) return;

        // --- Shaders ---
        const vertexShader = `
            varying vec2 vUv;
            varying float vElevation;
            varying vec3 vNormal;

            uniform float uTime;
            
            // Simplex noise function
            vec3 permute(vec3 x) { return mod(((x*34.0)+1.0)*x, 289.0); }

            float snoise(vec2 v){
                const vec4 C = vec4(0.211324865405187, 0.366025403784439,
                        -0.577350269189626, 0.024390243902439);
                vec2 i  = floor(v + dot(v, C.yy) );
                vec2 x0 = v -   i + dot(i, C.xx);
                vec2 i1;
                i1 = (x0.x > x0.y) ? vec2(1.0, 0.0) : vec2(0.0, 1.0);
                vec4 x12 = x0.xyxy + C.xxzz;
                x12.xy -= i1;
                i = mod(i, 289.0);
                vec3 p = permute( permute( i.y + vec3(0.0, i1.y, 1.0 ))
                + i.x + vec3(0.0, i1.x, 1.0 ));
                vec3 m = max(0.5 - vec3(dot(x0,x0), dot(x12.xy,x12.xy), dot(x12.zw,x12.zw)), 0.0);
                m = m*m ;
                m = m*m ;
                vec3 x = 2.0 * fract(p * C.www) - 1.0;
                vec3 h = abs(x) - 0.5;
                vec3 ox = floor(x + 0.5);
                vec3 a0 = x - ox;
                m *= 1.79284291400159 - 0.85373472095314 * ( a0*a0 + h*h );
                vec3 g;
                g.x  = a0.x  * x0.x  + h.x  * x0.y;
                g.yz = a0.yz * x12.xz + h.yz * x12.yw;
                return 130.0 * dot(m, g);
            }

            void main() {
                vUv = uv;

                vec3 pos = position;

                // Create the wave effect
                // We layer sine waves and noise to get that "organic fluid" look
                float elevation = sin(pos.x * 0.5 + uTime * 0.8) * 1.5;
                elevation += sin(pos.y * 1.0 + uTime * 1.2) * 0.5;
                
                // Add some noise for detail
                float noiseVal = snoise(vec2(pos.x * 0.5 + uTime * 0.4, pos.y * 0.5 + uTime * 0.4));
                elevation += noiseVal * 1.0;

                // Twist effect based on X position to make it look like a ribbon turning
                float twist = sin(pos.x * 0.2 + uTime * 0.6);
                pos.y += twist * 2.0;

                pos.z += elevation;

                vElevation = elevation;
                vNormal = normal;

                gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);
            }
        `;

        const fragmentShader = `
            varying vec2 vUv;
            varying float vElevation;
            
            uniform float uTime;

            void main() {
                // Colors from the design
                vec3 deepBlue = vec3(0.0, 0.1, 0.9);
                vec3 hotPink = vec3(1.0, 0.0, 0.6);
                vec3 cyan = vec3(0.0, 0.8, 1.0);
                vec3 white = vec3(1.0, 1.0, 1.0);
                vec3 gold = vec3(1.0, 0.6, 0.1);

                // Mix based on UV and Elevation
                // This creates the gradient flow across the surface
                float mixStrength = (vElevation + 2.0) / 4.0;
                
                // Base gradient
                vec3 color = mix(deepBlue, hotPink, vUv.x + sin(uTime * 0.6) * 0.2);
                
                // Add highlights based on elevation (simulating light hitting peaks)
                color = mix(color, cyan, smoothstep(0.4, 0.6, mixStrength));
                
                // Add the golden/white pearlescent edge
                float edge = sin(vUv.y * 10.0 + uTime * 2.0) * 0.5 + 0.5;
                color = mix(color, gold, edge * 0.2 * vUv.x);

                // Add fresnel-like effect for "glossy" look
                // We don't have true view vector here, so we fake it with mixStrength
                float gloss = smoothstep(0.7, 1.0, mixStrength);
                color += white * gloss * 0.4;

                // Transparency for the glass effect
                float alpha = 0.95;

                gl_FragColor = vec4(color, alpha);
            }
        `;

        // --- Setup Three.js ---
        const scene = new THREE.Scene();
        scene.background = null; // Transparent

        const camera = new THREE.PerspectiveCamera(45, window.innerWidth / window.innerHeight, 0.1, 100);
        camera.position.set(0, 0, 12);

        const renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true });
        renderer.setSize(window.innerWidth, window.innerHeight);
        renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));

        // Append to ref
        const container = mountRef.current;
        container.appendChild(renderer.domElement);

        // --- Geometry & Material ---
        const geometry = new THREE.PlaneGeometry(20, 10, 128, 64);
        const material = new THREE.ShaderMaterial({
            vertexShader,
            fragmentShader,
            uniforms: {
                uTime: { value: 0 },
            },
            side: THREE.DoubleSide,
            transparent: true,
        });

        const plane = new THREE.Mesh(geometry, material);
        plane.rotation.z = -0.2;
        plane.rotation.x = 0.2;
        scene.add(plane);

        const clock = new THREE.Clock();
        let animationFrameId;

        // --- Animation Loop ---
        const animate = () => {
            const elapsedTime = clock.getElapsedTime();
            material.uniforms.uTime.value = elapsedTime;
            renderer.render(scene, camera);
            animationFrameId = requestAnimationFrame(animate);
        };
        animate();

        // --- Event Listeners ---
        const handleResize = () => {
            if (!container) return;
            camera.aspect = window.innerWidth / window.innerHeight;
            camera.updateProjectionMatrix();
            renderer.setSize(window.innerWidth, window.innerHeight);
            renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
        };

        const handleMouseMove = (e) => {
            const x = e.clientX / window.innerWidth - 0.5;
            const y = e.clientY / window.innerHeight - 0.5;

            // Lerp camera position slightly (simple version)
            camera.position.x += (x * 1.0 - camera.position.x) * 0.05;
            camera.position.y += (-y * 1.0 - camera.position.y) * 0.05;
            camera.lookAt(0, 0, 0);
        };

        window.addEventListener('resize', handleResize);
        window.addEventListener('mousemove', handleMouseMove);

        // --- Cleanup ---
        return () => {
            window.removeEventListener('resize', handleResize);
            window.removeEventListener('mousemove', handleMouseMove);
            cancelAnimationFrame(animationFrameId);

            // Dispose Three.js resources
            geometry.dispose();
            material.dispose();
            renderer.dispose();

            if (container && container.contains(renderer.domElement)) {
                container.removeChild(renderer.domElement);
            }
        };
    }, []);

    return (
        <>
            {/* Grid Background */}
            <div className="grid-bg fixed inset-0 w-full h-full pointer-events-none z-[-2]"></div>

            {/* 3D Canvas Container */}
            <div
                ref={mountRef}
                id="canvas-container"
                className="fixed inset-0 w-full h-full z-[-1] mask-linear-fade-bottom pointer-events-none"
            ></div>

            <style>{`
                .grid-bg {
                    background-size: 80px 80px;
                    background-image: 
                        linear-gradient(to right, rgba(0,0,0,0.05) 1px, transparent 1px),
                        linear-gradient(to bottom, rgba(0,0,0,0.05) 1px, transparent 1px);
                }
                .mask-linear-fade-bottom { 
                    mask-image: linear-gradient(to bottom, black 80%, transparent 100%);
                    -webkit-mask-image: linear-gradient(to bottom, black 80%, transparent 100%);
                }
            `}</style>
        </>
    );
};

export default Background3D;
