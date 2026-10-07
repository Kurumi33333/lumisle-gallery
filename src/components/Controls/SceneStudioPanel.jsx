import React from 'react'
import { LIGHTING_PRESETS } from '../../hooks/useSceneStudio'

export function SceneStudioPanel({
  studioState,
  updateObjectTransform,
  updateLighting,
  updateViewport,
  setSelectedTarget,
  applyPreset,
  resetSelectedObject,
  resetAllToDefaults,
  copyConfigSnippet,
  panelOpen,
  setPanelOpen,
  activeTab,
  setActiveTab,
  copiedNotification,
}) {
  const { selectedTarget, objects, lighting, viewport } = studioState
  const currentObj = objects[selectedTarget] || objects.book
  const { gizmoMode, gizmoSpace, orbitEnabled, cameraZoom } = viewport

  const handleObjNumChange = (field, val, min, max) => {
    let num = parseFloat(val)
    if (isNaN(num)) return
    if (min !== undefined) num = Math.max(min, num)
    if (max !== undefined) num = Math.min(max, num)
    updateObjectTransform(selectedTarget, { [field]: num })
  }

  const handleLightNumChange = (field, val, min, max) => {
    let num = parseFloat(val)
    if (isNaN(num)) return
    if (min !== undefined) num = Math.max(min, num)
    if (max !== undefined) num = Math.min(max, num)
    updateLighting({ [field]: num })
  }

  const targetsList = [
    { key: 'book', label: '📖 主魔法书', hotkey: '1' },
    { key: 'camera', label: '📷 复古相机', hotkey: '2' },
    { key: 'bookStack', label: '📚 百科书堆', hotkey: '3' },
    { key: 'penLetter', label: '✒️ 钢笔信纸', hotkey: '4' },
    { key: 'candle', label: '🕯️ 黄铜烛台', hotkey: '5' },
    { key: 'plant', label: '🌿 橄榄盆栽', hotkey: '' },
    { key: 'keyLight', label: '☀️ 暖阳主光源', hotkey: '6' },
  ]

  return (
    <div className="book-transform-panel" style={styles.container}>
      {/* Floating Toggle Header */}
      <div style={styles.headerRow}>
        <button
          onClick={() => setPanelOpen(!panelOpen)}
          style={{
            ...styles.toggleBadge,
            backgroundColor: panelOpen ? 'rgba(232, 168, 106, 0.22)' : 'rgba(24, 24, 30, 0.85)',
            borderColor: panelOpen ? '#e8a86a' : 'rgba(255, 255, 255, 0.18)',
            color: panelOpen ? '#ffdcb0' : '#e6dfd5',
          }}
          title="按 H 键展开/收起控制台"
        >
          <span style={styles.badgeIcon}>⚙️</span>
          <span style={styles.badgeText}>全场景三维与光照控制台</span>
          <span style={styles.badgeChevron}>{panelOpen ? '▲' : '▼'}</span>
        </button>

        {copiedNotification && (
          <span style={styles.toast}>✓ 已复制全场景配置代码</span>
        )}
      </div>

      {panelOpen && (
        <div style={styles.card}>
          {/* Studio Navigation Tabs */}
          <div style={styles.tabNavRow}>
            <button
              onClick={() => setActiveTab('objects')}
              style={{
                ...styles.tabButton,
                ...(activeTab === 'objects' ? styles.activeTabButton : {}),
              }}
            >
              🎯 物体姿态
            </button>
            <button
              onClick={() => setActiveTab('lighting')}
              style={{
                ...styles.tabButton,
                ...(activeTab === 'lighting' ? styles.activeTabButton : {}),
              }}
            >
              ☀️ 影棚布光
            </button>
            <button
              onClick={() => setActiveTab('presets')}
              style={{
                ...styles.tabButton,
                ...(activeTab === 'presets' ? styles.activeTabButton : {}),
              }}
            >
              🎨 艺术预设
            </button>
          </div>

          {/* ========================================================= */}
          {/* TAB 1: 🎯 物体姿态 (Objects & Poses) */}
          {/* ========================================================= */}
          {activeTab === 'objects' && (
            <>
              {/* Scene Element Picker */}
              <div style={styles.sectionHeader}>
                <span style={styles.sectionTitle}>当前调节元素</span>
                <span style={styles.hotkeyHint}>数字键 1~6 切换</span>
              </div>

              <div style={styles.targetGrid}>
                {targetsList.map((item) => {
                  const isSelected = selectedTarget === item.key
                  return (
                    <button
                      key={item.key}
                      onClick={() => setSelectedTarget(item.key)}
                      style={{
                        ...styles.targetPill,
                        ...(isSelected ? styles.activeTargetPill : {}),
                      }}
                      title={`快捷键 ${item.hotkey || ''}`}
                    >
                      <span>{item.label}</span>
                      {item.hotkey && (
                        <span style={styles.pillHotkey}>({item.hotkey})</span>
                      )}
                    </button>
                  )
                })}
              </div>

              {/* 3D Gizmo Mode Selection */}
              <div style={styles.sectionHeader}>
                <span style={styles.sectionTitle}>3D 视口手柄 (Gizmo)</span>
                <span style={styles.hotkeyHint}>快捷键: W/E/R/Q</span>
              </div>

              <div style={styles.modeButtonGroup}>
                <button
                  onClick={() => updateViewport({ gizmoMode: 'none' })}
                  style={{
                    ...styles.modeButton,
                    ...(gizmoMode === 'none' ? styles.activeModeButton : {}),
                  }}
                  title="纯净模式 (快捷键 Q)"
                >
                  👁️ 纯净 (Q)
                </button>
                <button
                  onClick={() => updateViewport({ gizmoMode: 'translate' })}
                  style={{
                    ...styles.modeButton,
                    ...(gizmoMode === 'translate' ? styles.activeModeButton : {}),
                  }}
                  title="拖动位移 (快捷键 W)"
                >
                  ✥ 位移 (W)
                </button>
                <button
                  onClick={() => updateViewport({ gizmoMode: 'rotate' })}
                  style={{
                    ...styles.modeButton,
                    ...(gizmoMode === 'rotate' ? styles.activeModeButton : {}),
                  }}
                  title="旋转角度 (快捷键 E)"
                >
                  🔄 旋转 (E)
                </button>
                <button
                  onClick={() => updateViewport({ gizmoMode: 'scale' })}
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
                    updateViewport({
                      gizmoSpace: gizmoSpace === 'local' ? 'world' : 'local',
                    })
                  }
                  style={{
                    ...styles.pillOptionButton,
                    borderColor: gizmoSpace === 'local' ? '#e8a86a' : 'rgba(255,255,255,0.15)',
                  }}
                  title="切换控件坐标系: 局部(沿着物体自身方向) 或 世界(绝对上下前后)"
                >
                  坐标系: <b>{gizmoSpace === 'local' ? '局部 (Local)' : '世界 (World)'}</b>
                </button>

                <button
                  onClick={() => updateViewport({ orbitEnabled: !orbitEnabled })}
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

              {/* Viewport Zoom */}
              <div style={styles.zoomQuickRow}>
                <button
                  onClick={() =>
                    updateViewport({
                      cameraZoom: Math.max(0.6, Number(((cameraZoom || 1.0) - 0.1).toFixed(2))),
                    })
                  }
                  style={styles.zoomStepButton}
                  title="缩小视口镜头"
                >
                  🔍 - 缩小
                </button>
                <button
                  onClick={() => updateViewport({ cameraZoom: 1.0 })}
                  style={styles.zoomResetButton}
                  title="恢复 100% 原始镜头"
                >
                  100% 原始
                </button>
                <button
                  onClick={() =>
                    updateViewport({
                      cameraZoom: Math.min(2.5, Number(((cameraZoom || 1.0) + 0.1).toFixed(2))),
                    })
                  }
                  style={styles.zoomStepButton}
                  title="放大视口镜头"
                >
                  🔍 + 放大
                </button>
              </div>

              <ControlRow
                label="🔍 视口镜头缩放"
                hint="支持鼠标滚轮"
                value={cameraZoom}
                min={0.6}
                max={2.4}
                step={0.05}
                unit="x"
                onChange={(v) => updateViewport({ cameraZoom: Number(v.toFixed(2)) })}
                onNumChange={(v) => updateViewport({ cameraZoom: parseFloat(v) || 1.0 })}
              />

              <div style={styles.divider} />

              {/* Sliders for Currently Selected Object */}
              <div style={styles.sectionHeader}>
                <span style={styles.sectionTitle}>
                  {currentObj.name} · 姿态参数
                </span>
                <button
                  onClick={resetSelectedObject}
                  style={styles.smallResetBtn}
                  title="重置当前选中的元素"
                >
                  ↺ 重置本元素
                </button>
              </div>

              {/* Pos X */}
              <ControlRow
                label="⇆ 左右平移 (X)"
                value={currentObj.posX}
                min={-600}
                max={600}
                step={1}
                unit="mm"
                onChange={(v) => updateObjectTransform(selectedTarget, { posX: v })}
                onNumChange={(v) => handleObjNumChange('posX', v, -600, 600)}
              />

              {/* Pos Y */}
              <ControlRow
                label="↕️ 高度/升降 (Y)"
                value={currentObj.posY}
                min={-300}
                max={600}
                step={1}
                unit="mm"
                onChange={(v) => updateObjectTransform(selectedTarget, { posY: v })}
                onNumChange={(v) => handleObjNumChange('posY', v, -300, 600)}
                highlight
              />

              {/* Pos Z */}
              <ControlRow
                label="↔️ 前后深度 (Z)"
                value={currentObj.posZ}
                min={-600}
                max={600}
                step={1}
                unit="mm"
                onChange={(v) => updateObjectTransform(selectedTarget, { posZ: v })}
                onNumChange={(v) => handleObjNumChange('posZ', v, -600, 600)}
              />

              {/* Rot X */}
              <ControlRow
                label="📐 俯仰 (Pitch X)"
                value={currentObj.rotX}
                min={-180}
                max={180}
                step={0.5}
                unit="°"
                onChange={(v) => updateObjectTransform(selectedTarget, { rotX: v })}
                onNumChange={(v) => handleObjNumChange('rotX', v, -180, 180)}
              />

              {/* Rot Y */}
              <ControlRow
                label="🧭 偏航 (Yaw Y)"
                value={currentObj.rotY}
                min={-180}
                max={180}
                step={0.5}
                unit="°"
                onChange={(v) => updateObjectTransform(selectedTarget, { rotY: v })}
                onNumChange={(v) => handleObjNumChange('rotY', v, -180, 180)}
              />

              {/* Rot Z */}
              <ControlRow
                label="🔄 侧倾 (Roll Z)"
                value={currentObj.rotZ}
                min={-180}
                max={180}
                step={0.5}
                unit="°"
                onChange={(v) => updateObjectTransform(selectedTarget, { rotZ: v })}
                onNumChange={(v) => handleObjNumChange('rotZ', v, -180, 180)}
              />

              {/* Scale */}
              <ControlRow
                label="📏 尺寸比例 (Scale)"
                value={currentObj.scale}
                min={0.1}
                max={3.0}
                step={0.02}
                unit="x"
                onChange={(v) => updateObjectTransform(selectedTarget, { scale: Number(v.toFixed(2)) })}
                onNumChange={(v) => handleObjNumChange('scale', v, 0.1, 3.0)}
                highlight
              />

              {/* Grimoire Specific Breathing micro-animation */}
              {selectedTarget === 'book' && (
                <>
                  <div style={styles.divider} />
                  <div style={styles.sectionHeader}>
                    <span style={styles.sectionTitle}>主魔法书·呼吸微动画</span>
                    <label style={styles.switchLabel}>
                      <input
                        type="checkbox"
                        checked={currentObj.breathingEnabled}
                        onChange={(e) =>
                          updateObjectTransform('book', { breathingEnabled: e.target.checked })
                        }
                        style={styles.checkbox}
                      />
                      <span style={{ fontSize: '11px', color: currentObj.breathingEnabled ? '#a3e635' : '#888' }}>
                        {currentObj.breathingEnabled ? '呼吸激活' : '暂停呼吸'}
                      </span>
                    </label>
                  </div>

                  <ControlRow
                    label="🌬️ 呼吸幅度"
                    value={currentObj.breathAmp}
                    min={0}
                    max={16}
                    step={0.5}
                    unit="mm"
                    disabled={!currentObj.breathingEnabled}
                    onChange={(v) => updateObjectTransform('book', { breathAmp: v })}
                    onNumChange={(v) => handleObjNumChange('breathAmp', v, 0, 16)}
                  />

                  <ControlRow
                    label="⏱️ 呼吸周期"
                    value={currentObj.breathSpeed}
                    min={1.5}
                    max={8.0}
                    step={0.1}
                    unit="s"
                    disabled={!currentObj.breathingEnabled}
                    onChange={(v) => updateObjectTransform('book', { breathSpeed: v })}
                    onNumChange={(v) => handleObjNumChange('breathSpeed', v, 1.5, 8.0)}
                  />
                </>
              )}
            </>
          )}

          {/* ========================================================= */}
          {/* TAB 2: ☀️ 影棚布光 (Studio Lighting) */}
          {/* ========================================================= */}
          {activeTab === 'lighting' && (
            <>
              {/* 1. Key Sun Light */}
              <div style={styles.sectionHeader}>
                <span style={styles.sectionTitle}>☀️ 暖阳主光 (Sun Key Light)</span>
                <input
                  type="color"
                  value={lighting.keyLightColor}
                  onChange={(e) => updateLighting({ keyLightColor: e.target.value })}
                  style={styles.colorPicker}
                  title="选择主光颜色"
                />
              </div>

              <ControlRow
                label="✨ 主光强度"
                value={lighting.keyLightIntensity}
                min={0}
                max={8.0}
                step={0.1}
                unit=""
                onChange={(v) => updateLighting({ keyLightIntensity: Number(v.toFixed(1)) })}
                onNumChange={(v) => handleLightNumChange('keyLightIntensity', v, 0, 8.0)}
                highlight
              />

              {/* Sun Position shortcut */}
              <div style={styles.lightPosRow}>
                <button
                  onClick={() => setSelectedTarget('keyLight')}
                  style={styles.selectLightGizmoBtn}
                >
                  🎯 在 3D 中用手柄拖拽太阳位置
                </button>
              </div>

              <div style={styles.divider} />

              {/* 2. Side Fill Light */}
              <div style={styles.sectionHeader}>
                <span style={styles.sectionTitle}>🌅 侧向漫射暖光 (Side Fill Light)</span>
                <input
                  type="color"
                  value={lighting.fillLightColor}
                  onChange={(e) => updateLighting({ fillLightColor: e.target.value })}
                  style={styles.colorPicker}
                  title="选择侧光颜色"
                />
              </div>

              <ControlRow
                label="✨ 侧光强度"
                value={lighting.fillLightIntensity}
                min={0}
                max={4.0}
                step={0.05}
                unit=""
                onChange={(v) => updateLighting({ fillLightIntensity: Number(v.toFixed(2)) })}
                onNumChange={(v) => handleLightNumChange('fillLightIntensity', v, 0, 4.0)}
              />

              <div style={styles.divider} />

              {/* 3. Rim Light */}
              <div style={styles.sectionHeader}>
                <span style={styles.sectionTitle}>✨ 顶背轮廓光 (Rim Highlight)</span>
                <input
                  type="color"
                  value={lighting.rimLightColor}
                  onChange={(e) => updateLighting({ rimLightColor: e.target.value })}
                  style={styles.colorPicker}
                  title="选择轮廓光颜色"
                />
              </div>

              <ControlRow
                label="✨ 轮廓光强度"
                value={lighting.rimLightIntensity}
                min={0}
                max={3.0}
                step={0.05}
                unit=""
                onChange={(v) => updateLighting({ rimLightIntensity: Number(v.toFixed(2)) })}
                onNumChange={(v) => handleLightNumChange('rimLightIntensity', v, 0, 3.0)}
              />

              <div style={styles.divider} />

              {/* 4. Ambient Fill & Exposure */}
              <div style={styles.sectionHeader}>
                <span style={styles.sectionTitle}>💡 环境天光与暗部补偿 (Ambient)</span>
              </div>

              <ControlRow
                label="💡 综合环境补光"
                hint="提亮暗部、绝无死黑"
                value={lighting.ambientIntensity}
                min={0.1}
                max={2.5}
                step={0.05}
                unit=""
                onChange={(v) => updateLighting({ ambientIntensity: Number(v.toFixed(2)) })}
                onNumChange={(v) => handleLightNumChange('ambientIntensity', v, 0.1, 2.5)}
                highlight
              />

              <ControlRow
                label="☀️ 画面整体曝光"
                hint="ACES 胶片感"
                value={lighting.exposure}
                min={0.6}
                max={2.2}
                step={0.02}
                unit="EV"
                onChange={(v) => updateLighting({ exposure: Number(v.toFixed(2)) })}
                onNumChange={(v) => handleLightNumChange('exposure', v, 0.6, 2.2)}
                highlight
              />

              <div style={styles.divider} />

              {/* 5. Desk Material & Shadows */}
              <div style={styles.sectionHeader}>
                <span style={styles.sectionTitle}>🪵 桌面材质与投影 (Desk & Surface)</span>
                <input
                  type="color"
                  value={lighting.deskColor}
                  onChange={(e) => updateLighting({ deskColor: e.target.value })}
                  style={styles.colorPicker}
                  title="选择胡桃木桌面色调"
                />
              </div>

              <ControlRow
                label="✨ 桌面光滑度"
                hint="控制缎面反光"
                value={1.0 - lighting.deskRoughness}
                min={0.1}
                max={0.9}
                step={0.02}
                unit=""
                onChange={(v) => updateLighting({ deskRoughness: Number((1.0 - v).toFixed(2)) })}
                onNumChange={(v) => handleLightNumChange('deskRoughness', 1.0 - parseFloat(v), 0.1, 0.9)}
              />

              <ControlRow
                label="🌫️ 接触阴影深度"
                value={lighting.shadowOpacity}
                min={0.1}
                max={0.9}
                step={0.02}
                unit=""
                onChange={(v) => updateLighting({ shadowOpacity: Number(v.toFixed(2)) })}
                onNumChange={(v) => handleLightNumChange('shadowOpacity', v, 0.1, 0.9)}
              />

              <ControlRow
                label="💨 接触阴影柔焦"
                value={lighting.shadowBlur}
                min={0.5}
                max={4.0}
                step={0.1}
                unit=""
                onChange={(v) => updateLighting({ shadowBlur: Number(v.toFixed(1)) })}
                onNumChange={(v) => handleLightNumChange('shadowBlur', v, 0.5, 4.0)}
              />
            </>
          )}

          {/* ========================================================= */}
          {/* TAB 3: 🎨 艺术预设 (Presets) */}
          {/* ========================================================= */}
          {activeTab === 'presets' && (
            <div style={styles.presetsContainer}>
              <div style={styles.sectionHeader}>
                <span style={styles.sectionTitle}>经典影棚氛围预设库</span>
              </div>

              {Object.entries(LIGHTING_PRESETS).map(([key, p]) => (
                <div key={key} style={styles.presetCard}>
                  <div style={styles.presetCardHeader}>
                    <span style={styles.presetName}>{p.name}</span>
                    <button
                      onClick={() => applyPreset(key)}
                      style={styles.applyPresetBtn}
                    >
                      应用预设
                    </button>
                  </div>
                  <p style={styles.presetDesc}>{p.desc}</p>
                </div>
              ))}
            </div>
          )}

          <div style={styles.divider} />

          {/* Global Actions Bottom Bar */}
          <div style={styles.actionBar}>
            <button
              onClick={copyConfigSnippet}
              style={styles.actionPrimaryButton}
              title="将全场景全部元素姿态与影棚布光导出为完整代码"
            >
              📋 复制当前全场景配置代码
            </button>
            <div style={styles.actionDoubleRow}>
              <button
                onClick={resetSelectedObject}
                style={styles.actionSecondaryButton}
                title="重置当前选中的元素至初始姿态"
              >
                ↺ 重置当前物体
              </button>
              <button
                onClick={resetAllToDefaults}
                style={styles.actionSecondaryButton}
                title="重置所有元素与布光恢复至基准"
              >
                ↺ 重置全部默认
              </button>
            </div>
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
          value={value ?? 0}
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
            value={Number(Number(value ?? 0).toFixed(1))}
            disabled={disabled}
            onChange={(e) => onNumChange(e.target.value)}
            style={styles.numInput}
          />
          {unit && <span style={styles.unitText}>{unit}</span>}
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
    boxShadow: '0 4px 16px rgba(0, 0, 0, 0.4)',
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
    backgroundColor: 'rgba(34, 197, 94, 0.92)',
    color: '#ffffff',
    fontSize: '11px',
    fontWeight: 600,
    padding: '5px 10px',
    borderRadius: '12px',
    boxShadow: '0 4px 12px rgba(0, 0, 0, 0.25)',
  },
  card: {
    width: '330px',
    maxHeight: 'calc(100vh - 80px)',
    overflowY: 'auto',
    backgroundColor: 'rgba(20, 20, 26, 0.90)',
    backdropFilter: 'blur(22px)',
    borderRadius: '16px',
    border: '1px solid rgba(255, 255, 255, 0.14)',
    boxShadow: '0 14px 40px rgba(0, 0, 0, 0.6)',
    padding: '16px',
    color: '#f0ece1',
    display: 'flex',
    flexDirection: 'column',
    gap: '9px',
  },
  tabNavRow: {
    display: 'grid',
    gridTemplateColumns: '1fr 1fr 1fr',
    gap: '5px',
    backgroundColor: 'rgba(0, 0, 0, 0.35)',
    padding: '3px',
    borderRadius: '10px',
    marginBottom: '2px',
  },
  tabButton: {
    backgroundColor: 'transparent',
    border: 'none',
    color: '#aaa',
    padding: '6px 4px',
    borderRadius: '7px',
    fontSize: '11px',
    fontWeight: 600,
    cursor: 'pointer',
    transition: 'all 0.15s ease',
    textAlign: 'center',
  },
  activeTabButton: {
    backgroundColor: 'rgba(232, 168, 106, 0.25)',
    color: '#ffdcb0',
    fontWeight: 700,
  },
  targetGrid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(2, 1fr)',
    gap: '5px',
    marginTop: '2px',
    marginBottom: '2px',
  },
  targetPill: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: 'rgba(255, 255, 255, 0.05)',
    border: '1px solid rgba(255, 255, 255, 0.12)',
    color: '#ccc',
    padding: '6px 8px',
    borderRadius: '8px',
    fontSize: '11px',
    fontWeight: 600,
    cursor: 'pointer',
    transition: 'all 0.15s ease',
  },
  activeTargetPill: {
    backgroundColor: 'rgba(232, 168, 106, 0.28)',
    borderColor: '#e8a86a',
    color: '#ffe5c4',
    boxShadow: '0 0 10px rgba(232, 168, 106, 0.25)',
  },
  pillHotkey: {
    fontSize: '9px',
    opacity: 0.6,
  },
  sectionHeader: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: '2px',
  },
  sectionTitle: {
    fontSize: '11px',
    fontWeight: 700,
    color: '#e8a86a',
    letterSpacing: '0.04em',
    textTransform: 'uppercase',
  },
  hotkeyHint: {
    fontSize: '10px',
    color: 'rgba(255, 255, 255, 0.45)',
  },
  modeButtonGroup: {
    display: 'grid',
    gridTemplateColumns: 'repeat(4, 1fr)',
    gap: '5px',
    marginTop: '2px',
  },
  modeButton: {
    backgroundColor: 'rgba(255, 255, 255, 0.06)',
    border: '1px solid rgba(255, 255, 255, 0.12)',
    color: '#ccc',
    padding: '6px 2px',
    borderRadius: '7px',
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
  },
  smallResetBtn: {
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
    border: '1px solid rgba(255, 255, 255, 0.15)',
    color: '#bbb',
    padding: '2px 6px',
    borderRadius: '6px',
    fontSize: '9px',
    cursor: 'pointer',
  },
  colorPicker: {
    width: '24px',
    height: '20px',
    padding: 0,
    border: 'none',
    borderRadius: '4px',
    cursor: 'pointer',
    backgroundColor: 'transparent',
  },
  lightPosRow: {
    marginTop: '2px',
  },
  selectLightGizmoBtn: {
    width: '100%',
    backgroundColor: 'rgba(232, 168, 106, 0.16)',
    border: '1px dashed #e8a86a',
    color: '#ffdcb0',
    padding: '6px 8px',
    borderRadius: '7px',
    fontSize: '10px',
    fontWeight: 600,
    cursor: 'pointer',
    textAlign: 'center',
  },
  presetsContainer: {
    display: 'flex',
    flexDirection: 'column',
    gap: '8px',
  },
  presetCard: {
    backgroundColor: 'rgba(255, 255, 255, 0.04)',
    border: '1px solid rgba(255, 255, 255, 0.10)',
    borderRadius: '10px',
    padding: '10px',
    display: 'flex',
    flexDirection: 'column',
    gap: '4px',
  },
  presetCardHeader: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  presetName: {
    fontSize: '12px',
    fontWeight: 700,
    color: '#ffdcb0',
  },
  applyPresetBtn: {
    backgroundColor: 'rgba(232, 168, 106, 0.25)',
    border: '1px solid #e8a86a',
    color: '#fff',
    padding: '3px 8px',
    borderRadius: '6px',
    fontSize: '10px',
    fontWeight: 600,
    cursor: 'pointer',
  },
  presetDesc: {
    fontSize: '10px',
    color: 'rgba(255, 255, 255, 0.55)',
    margin: 0,
    lineHeight: 1.4,
  },
  divider: {
    height: '1px',
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
    margin: '3px 0',
  },
  row: {
    display: 'flex',
    flexDirection: 'column',
    gap: '3px',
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
    width: '60px',
  },
  numInput: {
    width: '40px',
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
    marginTop: '3px',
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
  actionDoubleRow: {
    display: 'flex',
    gap: '6px',
  },
  actionSecondaryButton: {
    flex: 1,
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
    color: '#ccc',
    border: '1px solid rgba(255, 255, 255, 0.15)',
    padding: '6px 8px',
    borderRadius: '8px',
    fontSize: '10px',
    fontWeight: 600,
    cursor: 'pointer',
    textAlign: 'center',
    transition: 'all 0.15s ease',
  },
}
