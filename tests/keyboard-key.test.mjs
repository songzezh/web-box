/**
 * @file Regression coverage: Keycap rendering, accessibility, dimensions, controlled
 * states and read-only versus interactive behavior. Test names specify individual
 * expected behaviors.
 *
 * 回归覆盖：键帽渲染、无障碍、尺寸、受控状态及只读与交互行为。 各测试名称说明具体预期行为。
 */
import { after, before, test } from 'node:test'
import assert from 'node:assert/strict'
import { JSDOM } from 'jsdom'
import { createServer } from 'vite'
import { createElement, act } from 'react'
import { createRoot } from 'react-dom/client'

let dom, server, root, KeyboardKey
/*
 * Set up the isolated DOM/module environment used by this file; browser APIs are test
 * doubles where provided.
 * 建立此文件使用的隔离 DOM 与模块环境；已提供的浏览器 API 替身仅用于测试。
 */
before(async () => {
  dom = new JSDOM('<div id="root"></div>')
  for (const name of ['window', 'document', 'Node', 'HTMLElement']) globalThis[name] = dom.window[name]
  globalThis.IS_REACT_ACT_ENVIRONMENT = true
  server = await createServer({ server: { middlewareMode: true, hmr: false, ws: false }, appType: 'custom' })
  KeyboardKey = (await server.ssrLoadModule('/src/components/keyboard/index.ts')).KeyboardKey
  root = createRoot(document.getElementById('root'))
})
/*
 * Release mounted roots, Vite resources and DOM handles as implemented below so the test
 * process can exit.
 * 按下方实现释放挂载根节点、Vite 资源及 DOM 引用，使测试进程正常退出。
 */
after(async () => { await act(async () => root.unmount()); await server.close(); dom.window.close() })
const render = props => act(async () => root.render(createElement(KeyboardKey, props)))

test('key content, optional decorative icon, width and native button behavior', async () => {
  let clicks = 0
  await render({ keyCode: 'Digit1', label: '1', secondaryLabel: '!', width: 64, onClick: () => clicks++ })
  const button = document.querySelector('button')
  assert.equal(button.type, 'button')
  assert.equal(button.dataset.keyCode, 'Digit1')
  assert.equal(button.style.getPropertyValue('--keyboard-key-width'), '64px')
  assert.equal(button.getAttribute('aria-label'), '1, !')
  assert.equal(button.querySelector('.keyboard-key__secondary').textContent, '!')
  await act(async () => button.click())
  assert.equal(clicks, 1)
  await render({ keyCode: 'MetaLeft', label: 'Cmd', size: 'wide', width: '25%', icon: createElement('svg'), 'aria-label': 'Command' })
  assert.equal(button.getAttribute('aria-label'), 'Command')
  assert.equal(button.style.getPropertyValue('--keyboard-key-width'), '25%')
  assert.equal(button.querySelector('.keyboard-key__icon').getAttribute('aria-hidden'), 'true')
})

test('disabled prop and state suppress clicks; pressed is controlled independently of hover', async () => {
  let clicks = 0
  for (const props of [{ state: 'disabled' }, { disabled: true, state: 'highlighted' }]) {
    await render({ keyCode: 'Enter', label: 'Enter', onClick: () => clicks++, ...props })
    const button = document.querySelector('button')
    assert.equal(button.disabled, true)
    await act(async () => button.click())
  }
  assert.equal(clicks, 0)
  await render({ keyCode: 'Enter', label: 'Enter', state: 'pressed' })
  assert.equal(document.querySelector('button').getAttribute('aria-pressed'), 'true')
  assert.ok(document.querySelector('button').classList.contains('keyboard-key--pressed'))
})

test('multiple highlighted keys and function labels remain independent; readonly legends do not activate', async () => {
  const labels = ['Esc', 'Tab', 'Caps Lock', 'Shift', 'Ctrl', 'Alt', 'Enter', 'Backspace', 'Space', 'Cmd', ...Array.from({ length: 12 }, (_, i) => `F${i + 1}`)]
  await act(async () => root.render(createElement('div', null, ...labels.map(label => createElement(KeyboardKey, { key: label, keyCode: label, label, state: 'highlighted', size: label === 'Space' ? 'space' : 'extra-wide' })))))
  assert.equal(document.querySelectorAll('button[aria-pressed="true"]').length, labels.length)
  let clicks = 0
  await render({ keyCode: 'KeyA', label: 'A', readOnly: true, onClick: () => clicks++ })
  assert.equal(document.querySelector('button'), null)
  const legend = document.querySelector('kbd')
  assert.equal(legend.tabIndex, -1)
  legend.click()
  assert.equal(clicks, 0)
})
