import React from 'react'

export function BookTransformPanel({
  transform,
  updateTransform,
  resetToDefaults,
  copyConfigSnippet,
  panelOpen,
  setPanelOpen,
  copiedNotification,
}) {
  const {
    posX,
    posY,
    posZ,
    rotX,
    rotY,
    rotZ,
    scale = 1.0,
    cameraZoom = 1.0,
    exposure = 1.18,
    ambientIntensity = 0.95,
    keyLightIntensity = 3.4,
    fillLightIntensity = 0.85,
    breathingEnabled,
    breathAmp,
    breathSpeed,
    gizmoMode,
    gizmoSpace,
    orbitEnabled,
  } = transform

  const handleNumChange = (field, val, min, max) => {
    let num = parseFloat(val)
    if (isNaN(num)) return
    if (min !== undefined) num = Math.max(min, num)
    if (max !== undefined) num = Math.min(max, num)
    updateTransform({ [field]: num })
  }

  const applyGoldenPreset = () => {
    updateTransform({
      exposure: 1.22,
      ambientIntensity: 1.10,
      keyLightIntensity: 3.6,
      fillLightIntensity: 0.95,
    })
  }

  return (
    <div className="book-transform-panel" style={styles.container}>
      {/* Floating Toggle Pill Button */}
      <div style={styles.headerRow}>
        <button
          onClick={() => setPanelOpen(!panelOpen)}
          style={{
            ...styles.toggleBadge,
            backgroundColor: panelOpen ? 'rgba(232, 168, 106, 0.22)' : 'rgba(24, 24, 30, 0.78)',
            borderColor: panelOpen ? '#e8a86a' : 'rgba(255, 255, 255, 0.18)',
            color: panelOpen ? '#ffdcb0' : '#e6dfd5',
          }}
          title="按 H 键展开/收起面板"
        >
          <span style={styles.badgeIcon}>⚙️</span>
          <span style={styles.badgeText}>3D 视口姿态与光照控制</span>
          <span style={styles.badgeChevron}>{panelOpen ? '▲' : '▼'}</span>
        </button>

        {copiedNotification && (
          <span style={styles.toast}>✓ 已复制参数到剪贴板</span>
        )}
      </div>

      {/* Expanded Control Card */}
      {panelOpen && (
        <div style={styles.card}>
          {/* Section 1: 3D Gizmo Controls */}
          <div style={styles.sectionHeader}>
            <span style={styles.sectionTitle}>3D 视口拖动控件 (Gizmo)</span>
            <span style={styles.hotkeyHint}>快捷键: W/E/R/Q</span>
          </div>

          <div style={styles.modeButtonGroup}>
            <button
              onClick={() => updateTransform({ gizmoMode: 'none' })}
              style={{
                ...styles.modeButton,
                ...(gizmoMode === 'none' ? styles.activeModeButton : {}),
              }}
              title="纯净模式 (快捷键 Q)"
            >
              👁️ 纯净 (Q)
            </button>
            <button
              onClick={() => updateTransform({ gizmoMode: 'translate' })}
              style={{
                ...styles.modeButton,
                ...(gizmoMode === 'translate' ? styles.activeModeButton : {}),
              }}
              title="拖动位移 (快捷键 W)"
            >
              ✥ 位移 (W)
            </button>
            <button
              onClick={() => updateTransform({ gizmoMode: 'rotate' })}
              style={{
                ...styles.modeButton,
                ...(gizmoMode === 'rotate' ? styles.activeModeButton : {}),
              }}
              title="旋转角度 (快捷键 E)"
            >
              🔄 旋转 (E)
            </button>
            <button
              onClick={() => updateTransform({ gizmoMode: 'scale' })}
              style={{
                ...styles.modeButton,
                ...(gizmoMode === 'scale' ? styles.activeModeButton : {}),
              }}
              title="缩放比例 (快捷键 R)"
            >
              📏 缩放 (R)
            </button>
          </div>

          <div style={styles.extraControlsRow}>
            <button
              onClick={() =>
                updateTransform({
                  gizmoSpace: gizmoSpace === 'local' ? 'world' : 'local',
                })
              }
              style={{
                ...styles.pillOptionButton,
                borderColor: gizmoSpace === 'local' ? '#e8a86a' : 'rgba(255,255,255,0.15)',
              }}
              title="切换控件坐标系: 局部(沿着书本自身方向) 或 世界(绝对上下前后)"
            >
              坐标系: <b>{gizmoSpace === 'local' ? '局部 (Local)' : '世界 (World)'}</b>
            </button>

            <button
              onClick={() => updateTransform({ orbitEnabled: !orbitEnabled })}
              style={{
                ...styles.pillOptionButton,
                backgroundColor: orbitEnabled ? 'rgba(100, 180, 255, 0.22)' : 'rgba(255, 255, 255, 0.05)',
                borderColor: orbitEnabled ? '#7dc1ff' : 'rgba(255, 255, 255, 0.15)',
                color: orbitEnabled ? '#b8e2ff' : '#ddd',
              }}
              title="允许鼠标自由拖拽旋转 3D 摄像机 360° 审视场景"
            >
              🎥 自由镜头: <b>{orbitEnabled ? '开启' : '锁定'}</b>
            </button>
          </div>

          <div style={styles.divider} />

          {/* Section 2: Zoom & Scale Controls (NEW) */}
          <div style={styles.sectionHeader}>
            <span style={styles.sectionTitle}>视口与模型缩放 (Zoom & Scale)</span>
          </div>

          {/* Zoom quick buttons */}
          <div style={styles.zoomQuickRow}>
            <button
              onClick={() =>
                updateTransform((prev) => ({
                  cameraZoom: Math.max(0.6, Number(((prev.cameraZoom || 1.0) - 0.1).toFixed(2))),
                }))
              }
              style={styles.zoomStepButton}
              title="缩小视口镜头"
            >
              🔍 - 缩小
            </button>
            <button
              onClick={() => updateTransform({ cameraZoom: 1.0 })}
              style={styles.zoomResetButton}
              title="恢复 100% 原始镜头"
            >
              100% 原始
            </button>
            <button
              onClick={() =>
                updateTransform((prev) => ({
                  cameraZoom: Math.min(2.5, Number(((prev.cameraZoom || 1.0) + 0.1).toFixed(2))),
                }))
              }
              style={styles.zoomStepButton}
              title="放大视口镜头"
            >
              🔍 + 放大
            </button>
          </div>

          {/* Camera Optical Zoom */}
          <ControlRow
            label="🔍 视口镜头缩放"
            hint="可直接滚轮缩放"
            value={cameraZoom}
            min={0.6}
            max={2.4}
            step={0.05}
            unit="x"
            onChange={(v) => updateTransform({ cameraZoom: Number(v.toFixed(2)) })}
            onNumChange={(v) => handleNumChange('cameraZoom', v, 0.6, 2.4)}
            highlight
          />

          {/* Model Mesh Scale */}
          <ControlRow
            label="📏 3D 模型尺寸"
            hint="实体网格比例"
            value={scale}
            min={0.4}
            max={2.0}
            step={0.05}
            unit="x"
            onChange={(v) => updateTransform({ scale: Number(v.toFixed(2)) })}
            onNumChange={(v) => handleNumChange('scale', v, 0.4, 2.0)}
          />

          <div style={styles.divider} />

          {/* Section 3: Warm Golden Lighting & Shadow Detail (NEW) */}
          <div style={styles.sectionHeader}>
            <span style={styles.sectionTitle}>暖阳采光与暗部细节 (Lighting)</span>
            <button
              onClick={applyGoldenPreset}
              style={styles.presetButton}
              title="一键应用参考图暖金采光预设"
            >
              ✨ 参考图预设
            </button>
          </div>

          {/* Exposure */}
          <ControlRow
            label="☀️ 画面曝光 (Exposure)"
            hint="控制整体亮度"
            value={exposure}
            min={0.7}
            max={2.0}
            step={0.02}
            unit="EV"
            onChange={(v) => updateTransform({ exposure: Number(v.toFixed(2)) })}
            onNumChange={(v) => handleNumChange('exposure', v, 0.7, 2.0)}
            highlight
          />

          {/* Ambient Fill: Solves crushed dark shadows */}
          <ControlRow
            label="💡 环境补光 (Ambient)"
            hint="提亮暗部、看清木纹"
            value={ambientIntensity}
            min={0.2}
            max={2.5}
            step={0.05}
            unit=""
            onChange={(v) => updateTransform({ ambientIntensity: Number(v.toFixed(2)) })}
            onNumChange={(v) => handleNumChange('ambientIntensity', v, 0.2, 2.5)}
            highlight
          />

          {/* Key Light (Sun) */}
          <ControlRow
            label="✨ 暖阳主光 (Key Sun)"
            value={keyLightIntensity}
            min={1.0}
            max={6.0}
            step={0.1}
            unit=""
            onChange={(v) => updateTransform({ keyLightIntensity: Number(v.toFixed(1)) })}
            onNumChange={(v) => handleNumChange('keyLightIntensity', v, 1.0, 6.0)}
          />

          {/* Fill Light (Side Warm Fill) */}
          <ControlRow
            label="🌅 侧向金辉 (Side Fill)"
            value={fillLightIntensity}
            min={0.2}
            max={3.0}
            step={0.05}
            unit=""
            onChange={(v) => updateTransform({ fillLightIntensity: Number(v.toFixed(2)) })}
            onNumChange={(v) => handleNumChange('fillLightIntensity', v, 0.2, 3.0)}
          />

          <div style={styles.divider} />

          {/* Section 4: Precise Pose Sliders & Inputs */}
          <div style={styles.sectionHeader}>
            <span style={styles.sectionTitle}>姿态角度微调 (Pose)</span>
          </div>

          {/* Rot X (Pitch / Reading slant) */}
          <ControlRow
            label="📐 仰角 (Pitch X)"
            hint="面向人眼视线"
            value={rotX}
            min={-20}
            max={65}
            step={0.1}
            unit="°"
            onChange={(v) => updateTransform({ rotX: v })}
            onNumChange={(v) => handleNumChange('rotX', v, -20, 65)}
          />

          {/* Rot Y (Yaw / Direction) */}
          <ControlRow
            label="🧭 偏航 (Yaw Y)"
            value={rotY}
            min={-60}
            max={60}
            step={0.1}
            unit="°"
            onChange={(v) => updateTransform({ rotY: v })}
            onNumChange={(v) => handleNumChange('rotY', v, -60, 60)}
          />

          {/* Rot Z (Roll / Tilt) */}
          <ControlRow
            label="🔄 侧倾 (Roll Z)"
            value={rotZ}
            min={-35}
            max={35}
            step={0.1}
            unit="°"
            onChange={(v) => updateTransform({ rotZ: v })}
            onNumChange={(v) => handleNumChange('rotZ', v, -35, 35)}
          />

          {/* Pos Y (Elevation) */}
          <ControlRow
            label="↕️ 悬浮高度 (Y)"
            value={posY}
            min={0}
            max={300}
            step={1}
            unit="mm"
            onChange={(v) => updateTransform({ posY: v })}
            onNumChange={(v) => handleNumChange('posY', v, 0, 300)}
          />

          {/* Pos Z (Depth) */}
          <ControlRow
            label="↔️ 前后距离 (Z)"
            value={posZ}
            min={-100}
            max={350}
            step={1}
            unit="mm"
            onChange={(v) => updateTransform({ posZ: v })}
            onNumChange={(v) => handleNumChange('posZ', v, -100, 350)}
          />

          {/* Pos X (Horizontal Shift) */}
          <ControlRow
            label="⇆ 左右平移 (X)"
            value={posX}
            min={-150}
            max={150}
            step={1}
            unit="mm"
            onChange={(v) => updateTransform({ posX: v })}
            onNumChange={(v) => handleNumChange('posX', v, -150, 150)}
          />

          <div style={styles.divider} />

          {/* Section 5: Breathing Animation Control */}
          <div style={styles.sectionHeader}>
            <span style={styles.sectionTitle}>呼吸微动画</span>
            <label style={styles.switchLabel}>
              <input
                type="checkbox"
                checked={breathingEnabled}
                onChange={(e) => updateTransform({ breathingEnabled: e.target.checked })}
                style={styles.checkbox}
              />
              <span style={{ fontSize: '11px', color: breathingEnabled ? '#a3e635' : '#888' }}>
                {breathingEnabled ? '呼吸激活' : '暂停呼吸'}
              </span>
            </label>
          </div>

          <ControlRow
            label="🌬️ 呼吸幅度"
            value={breathAmp}
            min={0}
            max={16}
            step={0.5}
            unit="mm"
            disabled={!breathingEnabled}
            onChange={(v) => updateTransform({ breathAmp: v })}
            onNumChange={(v) => handleNumChange('breathAmp', v, 0, 16)}
          />

          <ControlRow
            label="⏱️ 呼吸周期"
            value={breathSpeed}
            min={1.5}
            max={8.0}
            step={0.1}
            unit="s"
            disabled={!breathingEnabled}
            onChange={(v) => updateTransform({ breathSpeed: v })}
            onNumChange={(v) => handleNumChange('breathSpeed', v, 1.5, 8.0)}
          />

          <div style={styles.divider} />

          {/* Actions Bottom Bar */}
          <div style={styles.actionBar}>
            <button
              onClick={copyConfigSnippet}
              style={styles.actionPrimaryButton}
              title="将当前调整完毕的最佳参数导出为代码"
            >
              📋 复制当前全部参数代码
            </button>
            <button
              onClick={resetToDefaults}
              style={styles.actionSecondaryButton}
              title="恢复为经过视线与光照校准的推荐姿态"
            >
              ↺ 重置推荐默认
            </button>
          </div>
        </div>
      )}
    </div>
  )
}

function ControlRow({
  label,
  hint,
  value,
  min,
  max,
  step,
  unit,
  disabled,
  highlight,
  onChange,
  onNumChange,
}) {
  return (
    <div style={{ ...styles.row, opacity: disabled ? 0.38 : 1.0 }}>
      <div style={styles.rowLabelWrapper}>
        <span style={{ ...styles.rowLabel, color: highlight ? '#ffe1b3' : '#e6dfd5' }}>
          {label}
        </span>
        {hint && <span style={styles.rowHint}>{hint}</span>}
      </div>

      <div style={styles.rowControlWrapper}>
        <input
          type="range"
          min={min}
          max={max}
          step={step}
          value={value}
          disabled={disabled}
          onChange={(e) => onChange(parseFloat(e.target.value))}
          style={styles.slider}
        />
        <div style={styles.inputPill}>
          <input
            type="number"
            min={min}
            max={max}
            step={step}
            value={Number(value.toFixed(1))}
            disabled={disabled}
            onChange={(e) => onNumChange(e.target.value)}
            style={styles.numInput}
          />
          <span style={styles.unitText}>{unit}</span>
        </div>
      </div>
    </div>
  )
}

const styles = {
  container: {
    position: 'fixed',
    top: '18px',
    right: '18px',
    zIndex: 9999,
    fontFamily:
      '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif',
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'flex-end',
    userSelect: 'none',
  },
  headerRow: {
    display: 'flex',
    alignItems: 'center',
    gap: '8px',
    marginBottom: '8px',
  },
  toggleBadge: {
    display: 'flex',
    alignItems: 'center',
    gap: '7px',
    padding: '7px 14px',
    borderRadius: '20px',
    border: '1px solid',
    backdropFilter: 'blur(12px)',
    cursor: 'pointer',
    fontSize: '12px',
    fontWeight: 600,
    letterSpacing: '0.03em',
    boxShadow: '0 4px 16px rgba(0, 0, 0, 0.35)',
    transition: 'all 0.18s ease',
  },
  badgeIcon: {
    fontSize: '14px',
  },
  badgeText: {
    letterSpacing: '0.04em',
  },
  badgeChevron: {
    fontSize: '9px',
    opacity: 0.8,
  },
  toast: {
    backgroundColor: 'rgba(34, 197, 94, 0.9)',
    color: '#ffffff',
    fontSize: '11px',
    fontWeight: 600,
    padding: '5px 10px',
    borderRadius: '12px',
    boxShadow: '0 4px 12px rgba(0, 0, 0, 0.25)',
    animation: 'fadeIn 0.2s ease',
  },
  card: {
    width: '320px',
    maxHeight: 'calc(100vh - 80px)',
    overflowY: 'auto',
    backgroundColor: 'rgba(22, 22, 28, 0.88)',
    backdropFilter: 'blur(20px)',
    borderRadius: '16px',
    border: '1px solid rgba(255, 255, 255, 0.12)',
    boxShadow: '0 12px 36px rgba(0, 0, 0, 0.55)',
    padding: '16px',
    color: '#f0ece1',
    display: 'flex',
    flexDirection: 'column',
    gap: '10px',
  },
  sectionHeader: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: '2px',
  },
  sectionTitle: {
    fontSize: '12px',
    fontWeight: 700,
    color: '#e8a86a',
    letterSpacing: '0.04em',
    textTransform: 'uppercase',
  },
  hotkeyHint: {
    fontSize: '10px',
    color: 'rgba(255, 255, 255, 0.45)',
  },
  presetButton: {
    backgroundColor: 'rgba(232, 168, 106, 0.22)',
    border: '1px solid #e8a86a',
    color: '#ffdcb0',
    padding: '3px 8px',
    borderRadius: '12px',
    fontSize: '10px',
    fontWeight: 600,
    cursor: 'pointer',
    transition: 'all 0.15s ease',
  },
  modeButtonGroup: {
    display: 'grid',
    gridTemplateColumns: '1fr 1fr 1fr 1fr',
    gap: '5px',
    marginTop: '2px',
  },
  zoomQuickRow: {
    display: 'flex',
    gap: '6px',
    marginTop: '2px',
    marginBottom: '2px',
  },
  zoomStepButton: {
    flex: 1,
    backgroundColor: 'rgba(255, 255, 255, 0.07)',
    border: '1px solid rgba(255, 255, 255, 0.14)',
    color: '#eee',
    padding: '5px 4px',
    borderRadius: '6px',
    fontSize: '10px',
    fontWeight: 600,
    cursor: 'pointer',
    textAlign: 'center',
    transition: 'all 0.15s ease',
  },
  zoomResetButton: {
    flex: 1,
    backgroundColor: 'rgba(232, 168, 106, 0.15)',
    border: '1px solid rgba(232, 168, 106, 0.35)',
    color: '#ffdcb0',
    padding: '5px 4px',
    borderRadius: '6px',
    fontSize: '10px',
    fontWeight: 600,
    cursor: 'pointer',
    textAlign: 'center',
    transition: 'all 0.15s ease',
  },
  modeButton: {
    backgroundColor: 'rgba(255, 255, 255, 0.06)',
    border: '1px solid rgba(255, 255, 255, 0.12)',
    color: '#ccc',
    padding: '7px 2px',
    borderRadius: '8px',
    fontSize: '10px',
    fontWeight: 600,
    cursor: 'pointer',
    textAlign: 'center',
    transition: 'all 0.15s ease',
  },
  activeModeButton: {
    backgroundColor: 'rgba(232, 168, 106, 0.28)',
    borderColor: '#e8a86a',
    color: '#ffe5c4',
    boxShadow: '0 0 10px rgba(232, 168, 106, 0.3)',
  },
  extraControlsRow: {
    display: 'flex',
    gap: '6px',
    marginTop: '2px',
  },
  pillOptionButton: {
    flex: 1,
    backgroundColor: 'rgba(255, 255, 255, 0.05)',
    border: '1px solid rgba(255, 255, 255, 0.14)',
    color: '#ddd',
    padding: '6px 8px',
    borderRadius: '8px',
    fontSize: '10px',
    cursor: 'pointer',
    textAlign: 'center',
    transition: 'all 0.15s ease',
  },
  divider: {
    height: '1px',
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
    margin: '3px 0',
  },
  row: {
    display: 'flex',
    flexDirection: 'column',
    gap: '4px',
  },
  rowLabelWrapper: {
    display: 'flex',
    alignItems: 'baseline',
    justifyContent: 'space-between',
  },
  rowLabel: {
    fontSize: '11px',
    fontWeight: 600,
  },
  rowHint: {
    fontSize: '9px',
    color: 'rgba(232, 168, 106, 0.75)',
  },
  rowControlWrapper: {
    display: 'flex',
    alignItems: 'center',
    gap: '8px',
  },
  slider: {
    flex: 1,
    height: '5px',
    accentColor: '#e8a86a',
    cursor: 'pointer',
  },
  inputPill: {
    display: 'flex',
    alignItems: 'center',
    backgroundColor: 'rgba(0, 0, 0, 0.38)',
    border: '1px solid rgba(255, 255, 255, 0.12)',
    borderRadius: '6px',
    padding: '2px 5px',
    width: '56px',
  },
  numInput: {
    width: '38px',
    backgroundColor: 'transparent',
    border: 'none',
    color: '#fff',
    fontSize: '11px',
    fontWeight: 600,
    outline: 'none',
    textAlign: 'right',
  },
  unitText: {
    fontSize: '10px',
    color: 'rgba(255, 255, 255, 0.45)',
    marginLeft: '2px',
  },
  switchLabel: {
    display: 'flex',
    alignItems: 'center',
    gap: '5px',
    cursor: 'pointer',
  },
  checkbox: {
    accentColor: '#84cc16',
    cursor: 'pointer',
  },
  actionBar: {
    display: 'flex',
    flexDirection: 'column',
    gap: '6px',
    marginTop: '4px',
  },
  actionPrimaryButton: {
    backgroundColor: '#e8a86a',
    color: '#1a140d',
    border: 'none',
    padding: '8px 12px',
    borderRadius: '8px',
    fontSize: '12px',
    fontWeight: 700,
    cursor: 'pointer',
    letterSpacing: '0.02em',
    boxShadow: '0 2px 10px rgba(232, 168, 106, 0.35)',
    transition: 'all 0.15s ease',
  },
  actionSecondaryButton: {
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
    color: '#ccc',
    border: '1px solid rgba(255, 255, 255, 0.15)',
    padding: '6px 12px',
    borderRadius: '8px',
    fontSize: '11px',
    fontWeight: 600,
    cursor: 'pointer',
    transition: 'all 0.15s ease',
  },
}
