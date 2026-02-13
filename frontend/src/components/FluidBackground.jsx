import React, { useEffect, useRef } from 'react';
import * as THREE from 'three';

const FluidBackground = () => {
    const mountRef = useRef(null);

    useEffect(() => {
        const mount = mountRef.current;
        let width = window.innerWidth;
        let height = window.innerHeight;

        // Scene Setup
        const scene = new THREE.Scene();
        const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
        const renderer = new THREE.WebGLRenderer({ alpha: true });
        renderer.setSize(width, height);
        mount.appendChild(renderer.domElement);

        // Geometry & Material
        const geometry = new THREE.PlaneGeometry(2, 2);

        const fragmentShader = `
            uniform float uTime;
            uniform vec2 uResolution;
            
            // Simplex Noise (standard implementation)
            vec3 permute(vec3 x) { return mod(((x*34.0)+1.0)*x, 289.0); }
            float snoise(vec2 v) {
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
                vec2 uv = gl_FragCoord.xy / uResolution.xy;
                
                // Floating blobs/noise
                float time = uTime * 0.5;
                
                // Create multiple noise layers for fluid movement
                float n1 = snoise(uv * 1.5 + vec2(time * 0.2, time * 0.1));
                float n2 = snoise(uv * 2.0 - vec2(time * 0.3, time * 0.2));
                float n3 = snoise(uv * 1.0 + vec2(n1, n2)); // Domain warping

                // Color palette from user image (Cyan, Magenta, Purple)
                vec3 cyan = vec3(0.0, 0.87, 1.0);    // #00ddff
                vec3 magenta = vec3(1.0, 0.0, 0.8);  // #ff00cc
                vec3 purple = vec3(0.67, 0.0, 1.0);  // #aa00ff
                vec3 blue = vec3(0.1, 0.1, 0.8);

                // Mix based on noise values
                vec3 color = mix(purple, magenta, smoothstep(-0.5, 0.5, n1));
                color = mix(color, cyan, smoothstep(-0.3, 0.7, n2));
                color = mix(color, blue, smoothstep(0.5, 1.0, n3));
                
                // Add some brightness/bloom feel
                color += vec3(0.1) * max(0.0, n3);

                gl_FragColor = vec4(color, 1.0);
            }
        `;

        const material = new THREE.ShaderMaterial({
            uniforms: {
                uTime: { value: 0 },
                uResolution: { value: new THREE.Vector2(width, height) }
            },
            vertexShader: `
                void main() {
                    gl_Position = vec4(position, 1.0);
                }
            `,
            fragmentShader: fragmentShader,
            depthWrite: false,
            depthTest: false
        });

        const plane = new THREE.Mesh(geometry, material);
        scene.add(plane);

        // Animation Loop
        let animationFrameId;
        const clock = new THREE.Clock();

        const animate = () => {
            // Use timestamp for smooth animation
            material.uniforms.uTime.value = clock.getElapsedTime();
            renderer.render(scene, camera);
            animationFrameId = requestAnimationFrame(animate);
        };
        animate();

        // Resize Handling
        const handleResize = () => {
            width = window.innerWidth;
            height = window.innerHeight;
            renderer.setSize(width, height);
            material.uniforms.uResolution.value.set(width, height);
        };
        window.addEventListener('resize', handleResize);

        // Cleanup
        return () => {
            window.removeEventListener('resize', handleResize);
            cancelAnimationFrame(animationFrameId);
            mount.removeChild(renderer.domElement);
            geometry.dispose();
            material.dispose();
        };
    }, []);

    return (
        <div
            ref={mountRef}
            style={{
                position: 'fixed',
                top: 0,
                left: 0,
                width: '100%',
                height: '100%',
                zIndex: -1,
                opacity: 0.5 // 50% opacity as requested
            }}
        />
    );
};

export default FluidBackground;
