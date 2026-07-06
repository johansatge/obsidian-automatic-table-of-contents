import type { HeadingCache } from 'obsidian'
import type { TableOfContentsOptions } from './defaults.js'
import { getFormattedMarkdownHeading, isHeadingAllowed } from './markdown.js'

/**
 * Generate a table of contents markdown from a list of headings
 * @param headings - Array of heading objects from Obsidian's metadata cache
 * @param options - Configuration options for the table of contents
 * @returns Formatted markdown string for the table of contents
 */
export function getMarkdownFromHeadings(
  headings: HeadingCache[],
  options: TableOfContentsOptions,
  codeblockLineStart: number | null = null,
): string {
  const markdownHandlersByStyle = {
    nestedList: getMarkdownNestedListFromHeadings,
    nestedOrderedList: getMarkdownNestedOrderedListFromHeadings,
    inlineFirstLevel: getMarkdownInlineFirstLevelFromHeadings,
  }
  const scopedHeadings =
    options.scope === 'section' ? getSectionHeadings(headings, codeblockLineStart) : headings
  let titleMarkdown = ''
  if (options.title && options.title.length > 0) {
    const titleSeparator = options.style === 'inlineFirstLevel' ? ' ' : '\n'
    titleMarkdown += `${options.title}${titleSeparator}`
  }
  const markdownHeadings = markdownHandlersByStyle[options.style](scopedHeadings, options)
  if (markdownHeadings === null) {
    if (options.hideWhenEmpty) {
      return ''
    }
    return `${titleMarkdown}_Table of contents: no headings found_`
  }
  return titleMarkdown + markdownHeadings
}

/**
 * Slice a document's headings down to the descendants of the heading immediately
 * preceding a given line (the "anchor"). Used to scope a table of contents to a section.
 * @param headings - Full list of headings from Obsidian's metadata cache
 * @param codeblockLineStart - Line number of the codeblock that requested the scoped TOC, or null
 * @returns Headings that are descendants of the anchor heading, or the full list if no anchor is found
 */
export function getSectionHeadings(
  headings: HeadingCache[],
  codeblockLineStart: number | null,
): HeadingCache[] {
  if (codeblockLineStart === null) return headings
  let anchorIndex = -1
  for (const [index, heading] of headings.entries()) {
    if (heading.position.start.line < codeblockLineStart) {
      anchorIndex = index
    }
  }
  // No heading precedes the codeblock: fall back to document scope
  if (anchorIndex === -1) return headings
  const anchorLevel = headings[anchorIndex]?.level ?? 0
  const sectionHeadings: HeadingCache[] = []
  for (const heading of headings.slice(anchorIndex + 1)) {
    if (heading.level <= anchorLevel) break
    sectionHeadings.push(heading)
  }
  return sectionHeadings
}

function getMarkdownNestedListFromHeadings(
  headings: HeadingCache[],
  options: TableOfContentsOptions,
): string | null {
  return getMarkdownListFromHeadings(headings, false, options)
}

function getMarkdownNestedOrderedListFromHeadings(
  headings: HeadingCache[],
  options: TableOfContentsOptions,
): string | null {
  return getMarkdownListFromHeadings(headings, true, options)
}

function getMarkdownListFromHeadings(
  headings: HeadingCache[],
  isOrdered: boolean,
  options: TableOfContentsOptions,
): string | null {
  const prefix = isOrdered ? '1.' : '-'
  const lines: string[] = []
  const minLevel =
    options.minLevel > 0 ? options.minLevel : Math.min(...headings.map((heading) => heading.level))
  let unallowedLevel = 0
  for (const heading of headings) {
    if (unallowedLevel > 0 && heading.level > unallowedLevel) continue
    if (heading.level <= unallowedLevel) {
      unallowedLevel = 0
    }
    if (!isHeadingAllowed(heading.heading, options)) {
      unallowedLevel = heading.level
      continue
    }
    if (heading.level < minLevel) continue
    if (options.maxLevel > 0 && heading.level > options.maxLevel) continue
    if (heading.heading.length === 0) continue
    lines.push(
      `${'\t'.repeat(heading.level - minLevel)}${prefix} ${getFormattedMarkdownHeading(heading.heading, options)}`,
    )
  }
  return lines.length > 0 ? lines.join('\n') : null
}

function getMarkdownInlineFirstLevelFromHeadings(
  headings: HeadingCache[],
  options: TableOfContentsOptions,
): string | null {
  const minLevel =
    options.minLevel > 0 ? options.minLevel : Math.min(...headings.map((heading) => heading.level))
  const items = headings
    .filter((heading) => heading.level === minLevel)
    .filter((heading) => heading.heading.length > 0)
    .filter((heading) => isHeadingAllowed(heading.heading, options))
    .map((heading) => {
      return getFormattedMarkdownHeading(heading.heading, options)
    })
  return items.length > 0 ? items.join(' | ') : null
}
