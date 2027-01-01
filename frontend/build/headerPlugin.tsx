/** @jsxRuntime automatic */
import { renderToStaticMarkup } from 'react-dom/server'
import type { Plugin } from 'vite'
import { Brand, HeaderActions, HeaderFrame, LoginButton, NavLinks, PendingAvatar } from '../src/components/common/HeaderView'
import zhHome from '../src/locales/zh-CN/homepage.json'
import zhResume from '../src/locales/zh-CN/resume.json'
import zhAuth from '../src/locales/zh-CN/auth.json'
import enHome from '../src/locales/en-US/homepage.json'
import enResume from '../src/locales/en-US/resume.json'
import enAuth from '../src/locales/en-US/auth.json'

// Render before Vite processes HTML so it resolves the same logo URL as React.
const templates = [
  ['zh-CN', zhHome, zhResume, zhAuth],
  ['en-US', enHome, enResume, enAuth],
] as const

export const headerPlugin: Plugin = {
  name: 'initial-header',
  transformIndexHtml: {
    order: 'pre',
    handler(html) {
      const markup = templates.map(([lang, home, resume, auth]) => renderToStaticMarkup(
        <template id={`header-${lang}`}>
          <div className="app-layout" aria-hidden="true">
            <HeaderFrame>
              <Brand logo="/src/assets/logo.svg" {...home.brand} />
              <NavLinks pathname="" labels={[resume.list.myResumes, home.footer.product.templates, resume.list.settings]} />
              <HeaderActions label={home.starProject}>
                <div data-login="" className="flex shrink-0 items-center">
                  <LoginButton label={auth.login.title} />
                </div>
                <PendingAvatar />
              </HeaderActions>
            </HeaderFrame>
          </div>
        </template>,
      )).join('')
      return html.replace('<!-- initial-header -->', () => markup)
    },
  },
}
