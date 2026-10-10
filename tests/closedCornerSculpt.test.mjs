import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {
  BACK_CLOSED_TRIM_RANGES, BACK_CLOSED_TRIM_INDEX_COUNT,
  BACK_CLOSED_TRIM_TRIANGLES, CLOSED_TRIM_RELEASE_EASE,
  makeClosedBackIndices, showUntrimmedBackCover,
} from '../src/utils/closedCornerSculpt.js'

test('back sculpt closed surgery targets exact disconnected GLB components only',()=>{
  assert.equal(BACK_CLOSED_TRIM_INDEX_COUNT,541664*3)
  assert.equal(BACK_CLOSED_TRIM_TRIANGLES,2803)
  for(const [begin,end] of BACK_CLOSED_TRIM_RANGES){
    assert.ok(begin>=0&&end>begin&&end<=541664)
  }
  for(let i=1;i<BACK_CLOSED_TRIM_RANGES.length;i++)
    assert.ok(BACK_CLOSED_TRIM_RANGES[i][0]>=BACK_CLOSED_TRIM_RANGES[i-1][1])
})

test('closed trimmed index buffer keeps every non-target triangle untouched',()=>{
  const count=BACK_CLOSED_TRIM_INDEX_COUNT
  const original=new Uint32Array(count)
  for(let i=0;i<count;i++)original[i]=i
  const edited=makeClosedBackIndices(original)
  assert.ok(edited && edited!==original)
  let maskedCount=0
  for(let face=0;face<count/3;face++){
    const i=face*3
    const masked=BACK_CLOSED_TRIM_RANGES.some(([a,b])=>face>=a&&face<b)
    if(masked){
      maskedCount++
      assert.equal(edited[i],original[i])
      assert.equal(edited[i+1],edited[i])
      assert.equal(edited[i+2],edited[i])
    }else{
      for(let k=0;k<3;k++)assert.equal(edited[i+k],original[i+k])
    }
  }
  assert.equal(maskedCount,2803)
  assert.equal(original[3*56531+1],3*56531+1)
  assert.equal(makeClosedBackIndices(new Uint32Array(9)),null)
})

test('the complete rear ornament comes back before the first photo page is revealed',()=>{
  assert.ok(CLOSED_TRIM_RELEASE_EASE < .15)
  assert.equal(showUntrimmedBackCover(true,0),false)
  assert.equal(showUntrimmedBackCover(true,CLOSED_TRIM_RELEASE_EASE-.001),false)
  assert.equal(showUntrimmedBackCover(true,CLOSED_TRIM_RELEASE_EASE),true)
  assert.equal(showUntrimmedBackCover(true,1),true)
  assert.equal(showUntrimmedBackCover(false,0),true)
})

test('raw front cover, binding and pages are not changed by back-corner patch',()=>{
  const s=readFileSync(new URL('../src/components/Book/GrayboxBook.jsx',import.meta.url),'utf8')
  assert.match(s,/const closedBackCoverMesh = useMemo\(\(\) => \{/)
  assert.match(s,/makeClosedBackIndices\(source.index.array\)/)
  assert.match(s,/backCoverMesh.visible = original/)
  assert.match(s,/closedBackCoverMesh.visible = !original/)
  assert.match(s,/rightWingRef.current.position.x = rightWingPivotXForCoverEase\(cEase\)/)
  assert.match(s,/ref=\{leftWingRef\}/)
  assert.match(s,/ref=\{rightWingRef\}/)
})
