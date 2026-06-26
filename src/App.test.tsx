import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import App from './App'

describe('App', () => {
  it('renders footprints, furniture diffs and conversations', () => {
    render(<App />)
    expect(screen.getByRole('heading', { name: /JSONではなく/ })).toBeInTheDocument()
    expect(screen.getByText(/配置差分/)).toBeInTheDocument()
    expect(screen.getAllByText(/Mika|Ren|Yura|Koh|Aoi/).length).toBeGreaterThan(0)
  })

  it('operates weird input without rendering raw tags', async () => {
    const user = userEvent.setup()
    render(<App />)
    await user.type(screen.getByPlaceholderText(/svg/), '<svg onload=alert(1)>朝')
    await user.click(screen.getByRole('button', { name: /無害化して隔離/ }))
    expect(screen.getAllByText(/隔離瓶/).length).toBeGreaterThan(0)
    expect(document.body.textContent).not.toContain('onload=alert')
  })
})
