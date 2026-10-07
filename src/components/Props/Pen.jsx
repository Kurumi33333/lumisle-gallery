import React from 'react'

export function Pen({
  position = [-3.1, -0.148, 1.48],
  rotation = [0, 0.38, 0.02],
  scale = 1.25,
  ...props
}) {
  return (
    <group position={position} rotation={rotation} scale={scale} {...props}>
      {/* --- Main Pen Body & Barrel (along X-axis) --- */}
      <group rotation={[0, 0, Math.PI / 2]}>
        {/* Upper Barrel (luxury deep tortoiseshell / briarwood lacquer) */}
        <mesh position={[0, -0.25, 0]} castShadow receiveShadow>
          <cylinderGeometry args={[0.058, 0.054, 0.82, 32]} />
          <meshPhysicalMaterial
            color="#24120a"
            roughness={0.12}
            clearcoat={1.0}
            clearcoatRoughness={0.05}
          />
        </mesh>

        {/* Barrel End Gold Trim & Finial */}
        <mesh position={[0, -0.67, 0]} castShadow>
          <cylinderGeometry args={[0.048, 0.050, 0.03, 32]} />
          <meshStandardMaterial color="#f0c652" metalness={0.95} roughness={0.15} />
        </mesh>
        <mesh position={[0, -0.69, 0]} castShadow>
          <sphereGeometry args={[0.046, 16, 16]} />
          <meshPhysicalMaterial color="#24120a" roughness={0.12} clearcoat={1.0} />
        </mesh>

        {/* Center Triple 24K Gold Trim Bands */}
        <mesh position={[0, 0.17, 0]} castShadow>
          <cylinderGeometry args={[0.065, 0.065, 0.05, 32]} />
          <meshStandardMaterial color="#f0c652" metalness={0.95} roughness={0.15} />
        </mesh>
        <mesh position={[0, 0.205, 0]} castShadow>
          <cylinderGeometry args={[0.063, 0.063, 0.018, 32]} />
          <meshStandardMaterial color="#f0c652" metalness={0.95} roughness={0.15} />
        </mesh>

        {/* Pen Cap (posted / mounted forward, deep lacquer) */}
        <mesh position={[0, 0.58, 0]} castShadow receiveShadow>
          <cylinderGeometry args={[0.062, 0.066, 0.74, 32]} />
          <meshPhysicalMaterial
            color="#24120a"
            roughness={0.12}
            clearcoat={1.0}
            clearcoatRoughness={0.05}
          />
        </mesh>

        {/* Cap Top Gold Crown & Finial */}
        <mesh position={[0, 0.96, 0]} castShadow>
          <cylinderGeometry args={[0.056, 0.061, 0.04, 32]} />
          <meshStandardMaterial color="#f0c652" metalness={0.95} roughness={0.15} />
        </mesh>
        <mesh position={[0, 0.99, 0]} castShadow>
          <sphereGeometry args={[0.054, 16, 16]} />
          <meshStandardMaterial color="#f0c652" metalness={0.95} roughness={0.15} />
        </mesh>

        {/* Refined Gold Pocket Clip along the cap */}
        <group position={[0.064, 0.60, 0]} rotation={[0, 0, -0.02]}>
          <mesh castShadow>
            <boxGeometry args={[0.014, 0.62, 0.026]} />
            <meshStandardMaterial color="#f0c652" metalness={0.95} roughness={0.15} />
          </mesh>
          {/* Teardrop Clip Ball */}
          <mesh position={[-0.004, -0.31, 0]} castShadow>
            <sphereGeometry args={[0.022, 16, 16]} />
            <meshStandardMaterial color="#f0c652" metalness={0.95} roughness={0.15} />
          </mesh>
        </group>

        {/* Grip Section (tapered towards nib) */}
        <mesh position={[0, -0.76, 0]} castShadow>
          <cylinderGeometry args={[0.046, 0.054, 0.18, 32]} />
          <meshPhysicalMaterial color="#1a1412" roughness={0.20} />
        </mesh>

        {/* Gold Collar Ring */}
        <mesh position={[0, -0.855, 0]} castShadow>
          <cylinderGeometry args={[0.043, 0.045, 0.022, 32]} />
          <meshStandardMaterial color="#f0c652" metalness={0.95} roughness={0.15} />
        </mesh>

        {/* Two-Tone Luxury Nib: 24K Gold Outer Wings */}
        <mesh position={[0, -0.94, 0]} rotation={[Math.PI, Math.PI / 4, 0]} castShadow>
          <coneGeometry args={[0.038, 0.16, 4]} />
          <meshStandardMaterial color="#f5cf58" metalness={0.96} roughness={0.14} />
        </mesh>

        {/* Two-Tone Luxury Nib: Platinum Center Inlay */}
        <mesh position={[0, -0.938, 0]} rotation={[Math.PI, Math.PI / 4, 0]} castShadow>
          <coneGeometry args={[0.022, 0.155, 4]} />
          <meshStandardMaterial color="#e8e8e8" metalness={0.98} roughness={0.12} />
        </mesh>

        {/* Ink Feed underneath nib */}
        <mesh position={[0, -0.90, -0.012]} castShadow>
          <cylinderGeometry args={[0.020, 0.025, 0.09, 16]} />
          <meshStandardMaterial color="#0a0a0c" roughness={0.8} />
        </mesh>
      </group>
    </group>
  )
}
