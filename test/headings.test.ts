import type { HeadingCache } from 'obsidian'
import { describe, expect, test } from 'vitest'
import { getMarkdownFromHeadings } from '../src/headings.js'
import { parseOptionsFromSourceText } from '../src/options.js'

describe('Headings', () => {
  test('Returns default message if no headings', () => {
    const options = parseOptionsFromSourceText('')
    const md = getMarkdownFromHeadings([], options)
    expect(md).toContain('no headings found')
  })

  test('Returns empty TOC if no headings & option enabled', () => {
    const options = parseOptionsFromSourceText('')
    options.hideWhenEmpty = true
    const md = getMarkdownFromHeadings([], options)
    expect(md).toEqual('')
  })
})

function toHeadingAtLine(heading: string, level: number, line: number): HeadingCache {
  return {
    heading,
    level,
    position: {
      start: { line, col: 0, offset: 0 },
      end: { line, col: heading.length, offset: heading.length },
    },
  }
}

describe('Section-scoped headings', () => {
  // Doc structure (line: heading):
  // 0: # Doc title
  // 2: ## Section A
  // 4: ### Sub A1
  // 6: #### Sub A1a
  // 8: ## Section B
  const docHeadings: HeadingCache[] = [
    toHeadingAtLine('Doc title', 1, 0),
    toHeadingAtLine('Section A', 2, 2),
    toHeadingAtLine('Sub A1', 3, 4),
    toHeadingAtLine('Sub A1a', 4, 6),
    toHeadingAtLine('Section B', 2, 8),
  ]

  test('Includes only descendants of the anchor heading, across multiple levels', () => {
    const options = parseOptionsFromSourceText('scope: section')
    options.includeLinks = false
    // Codeblock placed right below "## Section A" (line 2)
    const md = getMarkdownFromHeadings(docHeadings, options, 3)
    expect(md).not.toContain('Doc title')
    expect(md).not.toContain('Section A')
    expect(md).toContain('Sub A1')
    expect(md).toContain('Sub A1a')
    expect(md).not.toContain('Section B')
  })

  test('A sibling heading at the same level stops the section', () => {
    const options = parseOptionsFromSourceText('scope: section')
    options.includeLinks = false
    // Codeblock placed right below "### Sub A1" (line 4)
    const md = getMarkdownFromHeadings(docHeadings, options, 5)
    expect(md).toContain('Sub A1a')
    expect(md).not.toContain('Section B')
  })

  test('Respects hideWhenEmpty when the anchor is the last heading in the file', () => {
    const options = parseOptionsFromSourceText('scope: section\nhideWhenEmpty: true')
    // Codeblock placed right below "## Section B" (line 8), which has no children
    const md = getMarkdownFromHeadings(docHeadings, options, 9)
    expect(md).toEqual('')
  })

  test('Falls back to document scope when no heading precedes the codeblock', () => {
    const options = parseOptionsFromSourceText('scope: section')
    options.includeLinks = false
    // Codeblock placed above the first heading in the file
    const md = getMarkdownFromHeadings(docHeadings, options, 0)
    expect(md).toContain('Doc title')
    expect(md).toContain('Section A')
    expect(md).toContain('Sub A1')
    expect(md).toContain('Section B')
  })

  test('Falls back to document scope when scope option is omitted', () => {
    const options = parseOptionsFromSourceText('')
    options.includeLinks = false
    const md = getMarkdownFromHeadings(docHeadings, options, 3)
    expect(md).toContain('Doc title')
    expect(md).toContain('Section B')
  })

  test('Combines with minLevel/maxLevel/include/exclude', () => {
    const options = parseOptionsFromSourceText('scope: section')
    options.includeLinks = false
    options.maxLevel = 3
    options.exclude = /Sub A1a/
    // Codeblock placed right below "## Section A" (line 2)
    const md = getMarkdownFromHeadings(docHeadings, options, 3)
    expect(md).toContain('Sub A1')
    expect(md).not.toContain('Sub A1a')
    expect(md).not.toContain('Section B')
  })
})
