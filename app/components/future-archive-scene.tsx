"use client";

import { ScrollControls, useScroll } from "@react-three/drei";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import type { RefObject } from "react";
import * as THREE from "three";
import {
  CH_HERO,
  HERO_MOTION,
  HERO_FORMULAS,
  MOBILE_BREAKPOINT,
  SCROLL_DAMPING,
  STORY_SCROLL_PAGES,
  progressWithinRange,
} from "../landing-config";

const PAPER_SIZE = [2.4, 3.15, 0.025] as const;
const LAYER_COUNT = 5;
const LAYER_CENTER = (LAYER_COUNT - 1) / 2;
const HERO_LAYOUT = { x: 0, y: -1.52, z: 0 } as const;
const PAPER_COLOR = "#f3efe3";
const INK_COLOR = "#243331";
const TEAL_COLOR = "#5eead4";

type Mark = Readonly<{
  layer: number;
  x: number;
  y: number;
  width: number;
  height: number;
  color: string;
}>;

type PointerPosition = {
  x: number;
  y: number;
};

type GlyphInstance = Readonly<{
  uv: readonly [number, number, number, number];
  position: readonly [number, number, number];
  phase: number;
  speed: number;
  scale: number;
}>;

const PAPER_LAYERS = [
  { x: 0, y: 0, z: 0 },
  { x: 0, y: 0, z: -0.012 },
  { x: 0, y: 0, z: -0.024 },
  { x: 0, y: 0, z: -0.036 },
  { x: 0, y: 0, z: -0.048 },
] as const;

const MARKS: readonly Mark[] = [
  { layer: 1, x: -0.76, y: 1.02, width: 0.08, height: 0.14, color: TEAL_COLOR },
  { layer: 1, x: -0.58, y: 1.06, width: 0.82, height: 0.075, color: INK_COLOR },
  { layer: 1, x: -0.58, y: 0.87, width: 0.56, height: 0.025, color: "#71817b" },
  { layer: 2, x: -0.58, y: 0.48, width: 0.78, height: 0.04, color: INK_COLOR },
  { layer: 2, x: -0.58, y: 0.31, width: 0.62, height: 0.025, color: "#71817b" },
  { layer: 3, x: -0.68, y: -0.19, width: 0.025, height: 0.7, color: TEAL_COLOR },
  { layer: 3, x: -0.34, y: 0.15, width: 0.65, height: 0.025, color: "#71817b" },
  { layer: 3, x: -0.34, y: -0.53, width: 0.65, height: 0.025, color: "#71817b" },
  { layer: 3, x: -0.66, y: -0.19, width: 0.025, height: 0.68, color: "#71817b" },
  { layer: 3, x: -0.01, y: -0.19, width: 0.025, height: 0.68, color: "#71817b" },
  { layer: 4, x: -0.58, y: -0.87, width: 1.05, height: 0.026, color: "#71817b" },
  { layer: 4, x: -0.58, y: -1.06, width: 0.88, height: 0.026, color: "#71817b" },
  { layer: 4, x: -0.58, y: -1.25, width: 0.96, height: 0.026, color: "#71817b" },
  { layer: 4, x: -0.58, y: -1.44, width: 0.72, height: 0.026, color: "#71817b" },
  { layer: 1, x: 1.23, y: 1.04, width: 0.3, height: 0.008, color: TEAL_COLOR },
  { layer: 2, x: 1.23, y: 0.4, width: 0.3, height: 0.008, color: TEAL_COLOR },
  { layer: 3, x: 1.23, y: -0.19, width: 0.3, height: 0.008, color: TEAL_COLOR },
  { layer: 4, x: 1.23, y: -1.05, width: 0.3, height: 0.008, color: TEAL_COLOR },
];

function createGlyphAtlas() {
  const gridSize = HERO_FORMULAS.atlasGridSize;
  const cellSize = HERO_FORMULAS.atlasCellSize;
  const atlasSize = gridSize * cellSize;
  const canvas = document.createElement("canvas");
  canvas.width = atlasSize;
  canvas.height = atlasSize;

  const context = canvas.getContext("2d");
  if (!context) throw new Error("Unable to create the formula glyph atlas.");

  context.clearRect(0, 0, atlasSize, atlasSize);
  context.fillStyle = "#c8d8d1";
  context.textAlign = "center";
  context.textBaseline = "middle";
  context.font = '800 96px "Times New Roman", serif';

  const uvRects = new Map<string, readonly [number, number, number, number]>();
  HERO_FORMULAS.glyphCharacters.forEach((glyph, index) => {
    const column = index % gridSize;
    const row = Math.floor(index / gridSize);
    const x = column * cellSize;
    const y = row * cellSize;
    context.fillText(glyph, x + cellSize / 2, y + cellSize / 2);
    uvRects.set(glyph, [
      x / atlasSize,
      1 - (y + cellSize) / atlasSize,
      cellSize / atlasSize,
      cellSize / atlasSize,
    ]);
  });

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.generateMipmaps = false;
  texture.minFilter = THREE.LinearFilter;
  texture.magFilter = THREE.LinearFilter;
  return { texture, uvRects };
}

function createGlyphInstances(
  uvRects: ReadonlyMap<string, readonly [number, number, number, number]>,
) {
  return HERO_FORMULAS.glyphRows.flatMap((row) => {
    const characters = Array.from(row.text);
    const lineWidth =
      (characters.length - 1) *
      HERO_FORMULAS.characterAdvance *
      row.scale;

    return characters.flatMap((character, index) => {
      const uv = uvRects.get(character);
      if (!uv) return [];

      return [{
        uv,
        position: [
          row.center[0] -
            lineWidth / 2 +
            index * HERO_FORMULAS.characterAdvance * row.scale,
          row.center[1],
          row.center[2],
        ] as const,
        phase: row.phase,
        speed: row.speed,
        scale: row.scale,
      } satisfies GlyphInstance];
    });
  });
}

function makeGlyphMaterial(texture: THREE.Texture) {
  return new THREE.ShaderMaterial({
    uniforms: {
      glyphAtlas: { value: texture },
      glyphTime: { value: 0 },
    },
    vertexShader: /* glsl */ `
      attribute vec4 glyphUvRect;
      attribute vec4 glyphMotion;
      uniform float glyphTime;
      varying vec2 vGlyphUv;
      varying float vGlyphFade;

      void main() {
        vGlyphUv = glyphUvRect.xy + uv * glyphUvRect.zw;
        float pulse =
          sin(glyphTime * glyphMotion.y + glyphMotion.x) *
          0.5 +
          0.5;
        vGlyphFade = smoothstep(0.08, 0.88, pulse);
        gl_Position =
          projectionMatrix *
          modelViewMatrix *
          instanceMatrix *
          vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform sampler2D glyphAtlas;
      varying vec2 vGlyphUv;
      varying float vGlyphFade;

      void main() {
        vec4 glyph = texture(glyphAtlas, vGlyphUv);
        if (glyph.a < 0.04) discard;
        gl_FragColor = vec4(glyph.rgb, glyph.a * vGlyphFade);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
    transparent: true,
    depthWrite: false,
  });
}

function HeroArtifact({
  pointer,
  reducedMotion,
}: {
  pointer: RefObject<PointerPosition>;
  reducedMotion: boolean;
}) {
  const scroll = useScroll();
  const compact = useThree((state) => state.size.width < MOBILE_BREAKPOINT);
  const artifactRef = useRef<THREE.Group>(null);
  const paperRef = useRef<THREE.InstancedMesh>(null);
  const marksRef = useRef<THREE.InstancedMesh>(null);
  const glyphsRef = useRef<THREE.InstancedMesh>(null);
  const transform = useMemo(() => new THREE.Object3D(), []);
  const atlas = useMemo(createGlyphAtlas, []);
  const glyphs = useMemo(
    () => createGlyphInstances(atlas.uvRects),
    [atlas],
  );
  const glyphGeometry = useMemo(() => {
    const geometry = new THREE.PlaneGeometry(
      HERO_FORMULAS.planeWidth,
      HERO_FORMULAS.planeHeight,
    );
    const uvRects = new Float32Array(glyphs.length * 4);
    const glyphMotion = new Float32Array(glyphs.length * 4);
    glyphs.forEach((glyph, index) => {
      uvRects.set(glyph.uv, index * 4);
      glyphMotion.set(
        [glyph.phase, glyph.speed * 0.55, glyph.scale, 0],
        index * 4,
      );
    });
    geometry.setAttribute(
      "glyphUvRect",
      new THREE.InstancedBufferAttribute(uvRects, 4),
    );
    geometry.setAttribute(
      "glyphMotion",
      new THREE.InstancedBufferAttribute(glyphMotion, 4),
    );
    return geometry;
  }, [glyphs]);
  const glyphMaterial = useMemo(
    () => makeGlyphMaterial(atlas.texture),
    [atlas.texture],
  );

  useEffect(() => () => {
    atlas.texture.dispose();
    glyphGeometry.dispose();
    glyphMaterial.dispose();
  }, [atlas.texture, glyphGeometry, glyphMaterial]);

  useLayoutEffect(() => {
    const marks = marksRef.current;
    if (!marks) return;

    MARKS.forEach((mark, index) => {
      marks.setColorAt(index, new THREE.Color(mark.color));
    });
    if (marks.instanceColor) marks.instanceColor.needsUpdate = true;
  }, []);

  useFrame((state, delta) => {
    const artifact = artifactRef.current;
    const paper = paperRef.current;
    const marks = marksRef.current;
    const glyphMesh = glyphsRef.current;
    if (!artifact || !paper || !marks || !glyphMesh) return;
    glyphMaterial.uniforms.glyphTime!.value = state.clock.elapsedTime;

    const heroProgress = reducedMotion
      ? HERO_MOTION.easingEnd
      : THREE.MathUtils.smoothstep(
          progressWithinRange(scroll.offset, CH_HERO),
          HERO_MOTION.easingStart,
          HERO_MOTION.easingEnd,
        );
    const layerDepth = reducedMotion
      ? HERO_MOTION.staticLayerDepth
      : heroProgress * HERO_MOTION.layerDepth;

    artifact.scale.setScalar(compact ? 0.78 : 1);
    const targetRotationX = reducedMotion || compact
      ? HERO_MOTION.easingStart
      : -pointer.current.y * HERO_MOTION.parallaxRotation;
    const targetRotationY = reducedMotion || compact
      ? HERO_MOTION.easingStart
      : pointer.current.x * HERO_MOTION.parallaxRotation;
    artifact.rotation.x = THREE.MathUtils.damp(
      artifact.rotation.x,
      targetRotationX,
      HERO_MOTION.parallaxDamping,
      delta,
    );
    artifact.rotation.y = THREE.MathUtils.damp(
      artifact.rotation.y,
      targetRotationY,
      HERO_MOTION.parallaxDamping,
      delta,
    );
    artifact.position.set(
      HERO_LAYOUT.x,
      HERO_LAYOUT.y +
        (reducedMotion
          ? HERO_MOTION.easingStart
          : Math.sin(state.clock.elapsedTime * HERO_MOTION.floatFrequency) *
            HERO_MOTION.floatAmplitude),
      HERO_LAYOUT.z,
    );

    PAPER_LAYERS.forEach((layer, index) => {
      const centeredLayer = index - LAYER_CENTER;
      transform.position.set(
        layer.x,
        layer.y,
        layer.z + centeredLayer * layerDepth,
      );
      transform.rotation.set(0, 0, 0);
      transform.scale.set(1, 1, 1);
      transform.updateMatrix();
      paper.setMatrixAt(index, transform.matrix);
    });
    paper.instanceMatrix.needsUpdate = true;

    MARKS.forEach((mark, index) => {
      const centeredLayer = mark.layer - LAYER_CENTER;
      const layerZ = PAPER_LAYERS[mark.layer]?.z ?? HERO_MOTION.easingStart;
      transform.position.set(
        mark.x,
        mark.y,
        layerZ + centeredLayer * layerDepth + PAPER_SIZE[2],
      );
      transform.rotation.set(0, 0, 0);
      transform.scale.set(mark.width, mark.height, 1);
      transform.updateMatrix();
      marks.setMatrixAt(index, transform.matrix);
    });
    marks.instanceMatrix.needsUpdate = true;

    const visibleGlyphCount = compact
      ? Math.min(HERO_FORMULAS.mobileGlyphCount, glyphs.length)
      : glyphs.length;
    glyphMesh.count = visibleGlyphCount;
    glyphs.slice(0, visibleGlyphCount).forEach((glyph, index) => {
      const effectiveSpeed = glyph.speed * 0.55;
      const drift =
        state.clock.elapsedTime * effectiveSpeed + glyph.phase;
      const fade =
        Math.sin(
          state.clock.elapsedTime * effectiveSpeed + glyph.phase,
        ) * 0.5 + 0.5;
      const pop = 0.82 + fade * 0.24;
      const x =
        glyph.position[0] +
        Math.sin(drift) * HERO_MOTION.formulaDriftX;
      const y =
        glyph.position[1] +
        Math.cos(drift) * HERO_MOTION.formulaDriftY;
      const inCentralZone =
        Math.abs(x) < HERO_MOTION.centralExclusionX &&
        Math.abs(y) < HERO_MOTION.centralExclusionY;
      transform.position.set(
        x,
        y,
        glyph.position[2],
      );
      transform.rotation.set(
        0,
        0,
        0,
      );
      transform.scale.set(
        inCentralZone ? 0.0001 : glyph.scale * pop,
        inCentralZone ? 0.0001 : glyph.scale * pop,
        inCentralZone ? 0.0001 : glyph.scale * pop,
      );
      transform.updateMatrix();
      glyphMesh.setMatrixAt(index, transform.matrix);
    });
    glyphMesh.instanceMatrix.needsUpdate = true;
  });

  return (
    <group ref={artifactRef} position={[HERO_LAYOUT.x, HERO_LAYOUT.y, HERO_LAYOUT.z]}>
      <instancedMesh
        ref={paperRef}
        args={[undefined, undefined, LAYER_COUNT]}
        frustumCulled={false}
      >
        <boxGeometry args={PAPER_SIZE} />
        <meshStandardMaterial color={PAPER_COLOR} roughness={0.92} />
      </instancedMesh>

      <instancedMesh
        ref={marksRef}
        args={[undefined, undefined, MARKS.length]}
        frustumCulled={false}
      >
        <boxGeometry args={[1, 1, 0.012]} />
        <meshBasicMaterial color="#ffffff" />
      </instancedMesh>

      <instancedMesh
        ref={glyphsRef}
        args={[glyphGeometry, glyphMaterial, glyphs.length]}
        frustumCulled={false}
      />
    </group>
  );
}

export default function FutureArchiveScene() {
  const pointer = useRef<PointerPosition>({ x: 0, y: 0 });
  const [reducedMotion, setReducedMotion] = useState(false);

  useEffect(() => {
    const mediaQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
    const updatePreference = () => setReducedMotion(mediaQuery.matches);
    updatePreference();
    mediaQuery.addEventListener("change", updatePreference);

    const handlePointerMove = (event: PointerEvent) => {
      if (
        mediaQuery.matches ||
        window.matchMedia("(pointer: coarse)").matches ||
        window.innerWidth < MOBILE_BREAKPOINT
      ) {
        return;
      }
      pointer.current.x = (event.clientX / window.innerWidth) * 2 - 1;
      pointer.current.y = (event.clientY / window.innerHeight) * 2 - 1;
    };

    window.addEventListener("pointermove", handlePointerMove, { passive: true });
    return () => {
      mediaQuery.removeEventListener("change", updatePreference);
      window.removeEventListener("pointermove", handlePointerMove);
    };
  }, []);

  return (
    <div className="future-scene" aria-hidden="true">
      <Canvas
        camera={{ position: [0, 0, 8.6], fov: 36 }}
        dpr={[1, 1.5]}
        frameloop={reducedMotion ? "demand" : "always"}
        gl={{ antialias: false, powerPreference: "high-performance" }}
      >
        <color attach="background" args={["#0a0e14"]} />
        <ambientLight intensity={1.6} />
        <directionalLight position={[-3, 5, 6]} intensity={1.5} />
        <ScrollControls pages={STORY_SCROLL_PAGES} damping={SCROLL_DAMPING}>
          <HeroArtifact pointer={pointer} reducedMotion={reducedMotion} />
        </ScrollControls>
      </Canvas>
    </div>
  );
}
