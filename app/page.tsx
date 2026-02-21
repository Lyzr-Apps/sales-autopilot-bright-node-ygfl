'use client'

import React, { useState, useEffect, useCallback, useRef } from 'react'
import { callAIAgent } from '@/lib/aiAgent'
import { copyToClipboard } from '@/lib/clipboard'
import { HiPlus, HiClipboard, HiCheck, HiPaperAirplane, HiEnvelope, HiDocumentText, HiChatBubbleLeftRight, HiMagnifyingGlass, HiChevronRight, HiBars3, HiXMark } from 'react-icons/hi2'
import { FiLinkedin, FiTwitter, FiInstagram, FiSend, FiCopy, FiCheck, FiEdit3, FiLoader, FiAlertCircle, FiCheckCircle, FiInfo, FiX, FiChevronDown, FiChevronUp } from 'react-icons/fi'
import { BiLogoGmail } from 'react-icons/bi'
import { RiSparklingLine, RiDraftLine, RiFileTextLine } from 'react-icons/ri'
import { TbBrandLinkedin, TbSeo } from 'react-icons/tb'

// ============================================================
// CONSTANTS
// ============================================================

const MANAGER_AGENT_ID = '699912a31e2ec8b5186f7daa'
const EMAIL_SENDER_AGENT_ID = '699912b45d02b31774efd6cf'

// ============================================================
// TYPES
// ============================================================

interface BlogSection {
  heading: string
  content: string
}

interface BlogContent {
  blog_title?: string
  meta_title?: string
  meta_description?: string
  keywords?: string[]
  headline_variations?: string[]
  introduction?: string
  sections?: BlogSection[]
  conclusion?: string
}

interface LinkedInPost {
  content?: string
  hashtags?: string[]
  posting_tip?: string
}

interface TwitterPost {
  content?: string
  hashtags?: string[]
}

interface InstagramCaption {
  content?: string
  hashtags?: string[]
  posting_tip?: string
}

interface SocialContent {
  linkedin_post?: LinkedInPost
  twitter_posts?: TwitterPost[]
  instagram_caption?: InstagramCaption
}

interface EmailDraft {
  draft_name?: string
  subject_line?: string
  body?: string
  cta_text?: string
  tone?: string
}

interface ContentSuite {
  campaign_summary?: string
  blog_content?: BlogContent
  social_content?: SocialContent
  email_drafts?: EmailDraft[]
}

interface CampaignRecord {
  id: string
  name: string
  createdAt: string
  status: 'generated' | 'emails_sent'
  formData: CampaignFormData
  content: ContentSuite
}

interface CampaignFormData {
  campaignGoal: string
  brandGuidelines: string
  targetAudience: string
  productInfo: string
  platforms: string[]
}

interface NotificationItem {
  id: string
  type: 'success' | 'error' | 'info'
  message: string
}

type AppView = 'welcome' | 'form' | 'content'
type ContentTab = 'blog' | 'social' | 'email' | 'seo'

// ============================================================
// HELPERS
// ============================================================

function extractContentSuite(result: any): ContentSuite {
  let data = result?.response?.result
  if (data && (data.blog_content || data.campaign_summary)) {
    return data as ContentSuite
  }
  if (data?.result && typeof data.result === 'object') {
    if (data.result.blog_content || data.result.campaign_summary) {
      return data.result as ContentSuite
    }
  }
  if (result?.raw_response) {
    try {
      const raw = typeof result.raw_response === 'string'
        ? JSON.parse(result.raw_response)
        : result.raw_response
      if (raw?.response?.result?.blog_content) return raw.response.result as ContentSuite
      if (raw?.result?.blog_content) return raw.result as ContentSuite
      if (raw?.blog_content) return raw as ContentSuite
    } catch { /* ignore */ }
  }
  if (typeof data === 'string') {
    try {
      const parsed = JSON.parse(data)
      if (parsed.blog_content || parsed.campaign_summary) return parsed as ContentSuite
    } catch { /* ignore */ }
  }
  return (data || {}) as ContentSuite
}

function renderMarkdown(text: string) {
  if (!text) return null
  return (
    <div className="space-y-2">
      {text.split('\n').map((line, i) => {
        if (line.startsWith('### '))
          return <h4 key={i} className="font-semibold text-sm mt-3 mb-1">{line.slice(4)}</h4>
        if (line.startsWith('## '))
          return <h3 key={i} className="font-semibold text-base mt-3 mb-1">{line.slice(3)}</h3>
        if (line.startsWith('# '))
          return <h2 key={i} className="font-bold text-lg mt-4 mb-2">{line.slice(2)}</h2>
        if (line.startsWith('- ') || line.startsWith('* '))
          return <li key={i} className="ml-4 list-disc text-sm leading-relaxed">{formatInline(line.slice(2))}</li>
        if (/^\d+\.\s/.test(line))
          return <li key={i} className="ml-4 list-decimal text-sm leading-relaxed">{formatInline(line.replace(/^\d+\.\s/, ''))}</li>
        if (!line.trim()) return <div key={i} className="h-1" />
        return <p key={i} className="text-sm leading-relaxed">{formatInline(line)}</p>
      })}
    </div>
  )
}

function formatInline(text: string) {
  const parts = text.split(/\*\*(.*?)\*\*/g)
  if (parts.length === 1) return text
  return parts.map((part, i) =>
    i % 2 === 1 ? <strong key={i} className="font-semibold">{part}</strong> : part
  )
}

function generateId(): string {
  return Date.now().toString(36) + Math.random().toString(36).substring(2, 9)
}

// ============================================================
// SAMPLE DATA
// ============================================================

const SAMPLE_CONTENT: ContentSuite = {
  campaign_summary: 'A comprehensive multi-channel marketing campaign for launching the new CloudVault Pro product, targeting mid-market SaaS decision makers. Content spans blog, social media, and email channels with consistent messaging around security, scalability, and ease of migration.',
  blog_content: {
    blog_title: '5 Signs Your Business Has Outgrown Its Current Cloud Storage Solution',
    meta_title: 'Cloud Storage Migration Guide | CloudVault Pro',
    meta_description: 'Discover the telltale signs your business needs a more powerful cloud storage solution and learn how CloudVault Pro simplifies enterprise migration.',
    keywords: ['cloud storage', 'enterprise migration', 'data security', 'SaaS scalability', 'CloudVault Pro'],
    headline_variations: [
      'Is Your Cloud Storage Holding You Back? 5 Warning Signs',
      'The Enterprise Guide to Smarter Cloud Storage in 2025',
      'Why Mid-Market Companies Are Switching to CloudVault Pro'
    ],
    introduction: 'As your business scales, your cloud storage needs evolve dramatically. What once worked for a team of 20 quickly becomes a bottleneck at 200. In this guide, we explore the critical indicators that signal it is time to upgrade -- and how to make the transition seamlessly.',
    sections: [
      {
        heading: 'Sign 1: Your Team Spends More Time Managing Storage Than Using It',
        content: 'When your IT team dedicates hours each week to manual file organization, permission management, and storage allocation, it is a clear sign your current solution lacks the automation capabilities your growing business demands. CloudVault Pro automates 90% of these routine tasks.'
      },
      {
        heading: 'Sign 2: Security Compliance Is Becoming a Nightmare',
        content: 'As regulations like GDPR, HIPAA, and SOC 2 evolve, your storage solution must keep pace. Legacy platforms often lack built-in compliance tools, leaving your data vulnerable and your team scrambling during audits. Enterprise-grade encryption and automated compliance reporting are no longer optional -- they are essential.'
      },
      {
        heading: 'Sign 3: Collaboration Bottlenecks Are Slowing Your Teams',
        content: 'Remote and hybrid work models demand real-time collaboration features. If your team is emailing files, struggling with version conflicts, or unable to co-edit documents, your storage solution is actively hindering productivity rather than enabling it.'
      }
    ],
    conclusion: 'The decision to migrate cloud storage is never trivial, but the cost of staying on an inadequate platform compounds daily. CloudVault Pro offers a white-glove migration service that transfers your data with zero downtime, ensuring business continuity while you upgrade to enterprise-grade capabilities.'
  },
  social_content: {
    linkedin_post: {
      content: 'Your cloud storage should scale with your ambition, not limit it.\n\nWe surveyed 500+ mid-market CTOs and found that 73% are actively evaluating new storage solutions. The top three reasons?\n\n1. Security compliance gaps\n2. Collaboration bottlenecks\n3. Rising per-seat costs\n\nIf any of these sound familiar, it might be time to explore what modern enterprise storage looks like.\n\nLearn more about CloudVault Pro -- link in comments.',
      hashtags: ['#CloudStorage', '#EnterpriseTech', '#SaaS', '#DataSecurity', '#DigitalTransformation'],
      posting_tip: 'Post on Tuesday or Wednesday between 8-10 AM for maximum engagement with B2B decision makers.'
    },
    twitter_posts: [
      {
        content: 'Your cloud storage should grow with your business, not hold it back. 73% of mid-market CTOs are actively looking for better solutions. Are you one of them?',
        hashtags: ['#CloudVaultPro', '#SaaS']
      },
      {
        content: 'Security. Scalability. Simplicity. Three things your cloud storage must deliver in 2025. We built CloudVault Pro around all three.',
        hashtags: ['#EnterpriseTech', '#CloudStorage']
      },
      {
        content: 'Zero-downtime migration. Enterprise encryption. Real-time collaboration. This is what modern cloud storage looks like.',
        hashtags: ['#CloudVaultPro', '#Innovation']
      }
    ],
    instagram_caption: {
      content: 'Behind every great team is infrastructure that just works.\n\nCloudVault Pro was built for the companies that have outgrown their starter solutions -- the ones ready for enterprise-grade security, seamless collaboration, and storage that scales without the sticker shock.\n\nYour data deserves better. Your team deserves better.',
      hashtags: ['#CloudStorage', '#TechStartup', '#SaaS', '#BusinessGrowth', '#TeamProductivity', '#CloudVaultPro'],
      posting_tip: 'Use a clean, minimal infographic or data visualization as the visual. Post between 11 AM - 1 PM on weekdays.'
    }
  },
  email_drafts: [
    {
      draft_name: 'Initial Outreach',
      subject_line: 'Is your cloud storage keeping up with your growth?',
      body: 'Hi there,\n\nAs companies scale past the 100-employee mark, cloud storage often becomes an unexpected bottleneck. Manual file management, compliance gaps, and collaboration friction start eating into productivity.\n\nWe built CloudVault Pro specifically for mid-market teams navigating this transition. Our platform offers:\n\n- Automated compliance reporting (GDPR, HIPAA, SOC 2)\n- Real-time co-editing with zero version conflicts\n- Zero-downtime migration from any existing provider\n\nWould you be open to a 15-minute conversation about how we can simplify your cloud infrastructure?\n\nBest regards,\nThe CloudVault Pro Team',
      cta_text: 'Schedule a Demo',
      tone: 'Professional'
    },
    {
      draft_name: 'Follow-Up Nurture',
      subject_line: 'The hidden cost of outdated cloud storage',
      body: 'Hi there,\n\nDid you know that the average mid-market company loses 12 hours per week to manual cloud storage management? That is over 600 hours per year -- time your team could spend on strategic initiatives.\n\nOur latest case study shows how TechScale Inc. reduced their storage overhead by 67% after migrating to CloudVault Pro, while simultaneously improving their compliance posture.\n\nI would love to share how we could achieve similar results for your team.\n\nBest regards,\nThe CloudVault Pro Team',
      cta_text: 'Read the Case Study',
      tone: 'Informative'
    }
  ]
}

const SAMPLE_FORM: CampaignFormData = {
  campaignGoal: 'Launch awareness campaign for CloudVault Pro targeting mid-market SaaS companies',
  brandGuidelines: 'Professional but approachable tone. Avoid jargon. Focus on outcomes over features. Use data-driven claims where possible.',
  targetAudience: 'CTOs and IT Directors at mid-market SaaS companies (100-500 employees) who are experiencing growing pains with their current cloud infrastructure.',
  productInfo: 'CloudVault Pro: Enterprise-grade cloud storage with automated compliance, real-time collaboration, and zero-downtime migration. Key differentiators: 99.99% uptime SLA, SOC 2/GDPR/HIPAA compliance built-in, white-glove migration service.',
  platforms: ['LinkedIn', 'Twitter/X', 'Blog', 'Email']
}

// ============================================================
// ERROR BOUNDARY
// ============================================================

class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  { hasError: boolean; error: string }
> {
  constructor(props: { children: React.ReactNode }) {
    super(props)
    this.state = { hasError: false, error: '' }
  }
  static getDerivedStateFromError(error: Error) {
    return { hasError: true, error: error.message }
  }
  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex items-center justify-center bg-background text-foreground">
          <div className="text-center p-8 max-w-md">
            <h2 className="text-xl font-semibold mb-2">Something went wrong</h2>
            <p className="text-muted-foreground mb-4 text-sm">{this.state.error}</p>
            <button onClick={() => this.setState({ hasError: false, error: '' })}
              className="px-4 py-2 bg-primary text-primary-foreground rounded-md text-sm">
              Try again
            </button>
          </div>
        </div>
      )
    }
    return this.props.children
  }
}

// ============================================================
// SUB-COMPONENTS
// ============================================================

function NotificationBar({ notifications, onDismiss }: {
  notifications: NotificationItem[]
  onDismiss: (id: string) => void
}) {
  if (notifications.length === 0) return null
  return (
    <div className="space-y-2 mb-4">
      {notifications.map(n => (
        <div key={n.id} className={`flex items-center justify-between px-4 py-3 rounded-lg border-l-4 ${n.type === 'success' ? 'border-l-green-500 bg-green-500/10' : n.type === 'error' ? 'border-l-red-500 bg-red-500/10' : 'border-l-amber-500 bg-amber-500/10'}`}>
          <div className="flex items-center gap-2 text-sm">
            {n.type === 'success' && <FiCheckCircle className="w-4 h-4 text-green-400 flex-shrink-0" />}
            {n.type === 'error' && <FiAlertCircle className="w-4 h-4 text-red-400 flex-shrink-0" />}
            {n.type === 'info' && <FiInfo className="w-4 h-4 text-amber-400 flex-shrink-0" />}
            <span>{n.message}</span>
          </div>
          <button onClick={() => onDismiss(n.id)} className="text-muted-foreground hover:text-foreground transition-colors ml-2 flex-shrink-0">
            <FiX className="w-4 h-4" />
          </button>
        </div>
      ))}
    </div>
  )
}

function CopyButton({ text, label }: { text: string; label?: string }) {
  const [copied, setCopied] = useState(false)
  const handleCopy = async () => {
    const ok = await copyToClipboard(text)
    if (ok) {
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    }
  }
  return (
    <button onClick={handleCopy} className="inline-flex items-center gap-1.5 text-xs text-muted-foreground hover:text-foreground transition-colors px-2 py-1 rounded-md hover:bg-secondary" title="Copy to clipboard">
      {copied ? <FiCheck className="w-3.5 h-3.5 text-green-400" /> : <FiCopy className="w-3.5 h-3.5" />}
      {label && <span>{copied ? 'Copied' : label}</span>}
    </button>
  )
}

function TagChip({ text }: { text: string }) {
  return (
    <span className="inline-block px-2.5 py-1 text-xs rounded-md bg-accent/20 text-accent-foreground border border-accent/30 font-mono tracking-wide">
      {text}
    </span>
  )
}

function SkeletonLoader() {
  return (
    <div className="space-y-6 p-6">
      <div className="flex items-center gap-3 mb-2">
        <RiSparklingLine className="w-5 h-5 text-accent animate-pulse" />
        <span className="text-sm text-muted-foreground animate-pulse">Generating your content suite...</span>
      </div>
      <div className="space-y-4">
        <div className="h-6 w-3/4 bg-muted rounded-lg animate-pulse" />
        <div className="h-4 w-full bg-muted rounded-lg animate-pulse" />
        <div className="h-4 w-5/6 bg-muted rounded-lg animate-pulse" />
        <div className="h-4 w-2/3 bg-muted rounded-lg animate-pulse" />
      </div>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="h-32 bg-muted rounded-lg animate-pulse" />
        <div className="h-32 bg-muted rounded-lg animate-pulse" />
      </div>
      <div className="space-y-3">
        <div className="h-4 w-1/2 bg-muted rounded-lg animate-pulse" />
        <div className="h-20 bg-muted rounded-lg animate-pulse" />
      </div>
    </div>
  )
}

function PlatformCheckbox({ label, checked, onChange }: {
  label: string; checked: boolean; onChange: (v: boolean) => void
}) {
  return (
    <label className="flex items-center gap-2 cursor-pointer group">
      <div className={`w-4 h-4 rounded border flex items-center justify-center transition-all ${checked ? 'bg-accent border-accent' : 'border-border hover:border-muted-foreground'}`}>
        {checked && <HiCheck className="w-3 h-3 text-accent-foreground" />}
      </div>
      <span className="text-sm text-foreground group-hover:text-foreground/80 transition-colors">{label}</span>
    </label>
  )
}

function StatusBadge({ status }: { status: string }) {
  const colorMap: Record<string, string> = {
    generated: 'bg-amber-500/15 text-amber-400 border-amber-500/30',
    emails_sent: 'bg-green-500/15 text-green-400 border-green-500/30',
    Draft: 'bg-muted text-muted-foreground border-border',
    'Sending...': 'bg-blue-500/15 text-blue-400 border-blue-500/30',
    Sent: 'bg-green-500/15 text-green-400 border-green-500/30',
    Error: 'bg-red-500/15 text-red-400 border-red-500/30',
  }
  const cls = colorMap[status] || 'bg-muted text-muted-foreground border-border'
  return (
    <span className={`inline-flex items-center px-2 py-0.5 text-xs rounded-md border ${cls}`}>
      {status === 'generated' ? 'Generated' : status === 'emails_sent' ? 'Emails Sent' : status}
    </span>
  )
}

function AgentInfoPanel({ activeAgentId }: { activeAgentId: string | null }) {
  const agents = [
    { id: MANAGER_AGENT_ID, name: 'Campaign Orchestrator', purpose: 'Coordinates blog, social, and email content generation' },
    { id: EMAIL_SENDER_AGENT_ID, name: 'Email Sender', purpose: 'Sends finalized email drafts via Gmail' },
  ]
  return (
    <div className="mt-6 p-4 rounded-lg bg-card border border-border">
      <h4 className="text-xs font-medium tracking-wider uppercase text-muted-foreground mb-3">Agents</h4>
      <div className="space-y-2">
        {agents.map(a => (
          <div key={a.id} className="flex items-center gap-2">
            <div className={`w-2 h-2 rounded-full flex-shrink-0 ${activeAgentId === a.id ? 'bg-green-400 animate-pulse' : 'bg-muted-foreground/40'}`} />
            <div className="min-w-0">
              <p className="text-xs font-medium truncate">{a.name}</p>
              <p className="text-xs text-muted-foreground truncate">{a.purpose}</p>
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}

// ============================================================
// EMAIL DRAFT CARD
// ============================================================

function EmailDraftCard({ draft, index, onSend, sendingStatus, activeAgentId }: {
  draft: EmailDraft
  index: number
  onSend: (subject: string, body: string, recipients: string) => void
  sendingStatus: string
  activeAgentId: string | null
}) {
  const [editSubject, setEditSubject] = useState(draft?.subject_line ?? '')
  const [editBody, setEditBody] = useState(draft?.body ?? '')
  const [recipientInput, setRecipientInput] = useState('')
  const [recipients, setRecipients] = useState<string[]>([])

  useEffect(() => {
    setEditSubject(draft?.subject_line ?? '')
    setEditBody(draft?.body ?? '')
  }, [draft?.subject_line, draft?.body])

  const addRecipient = () => {
    const email = recipientInput.trim()
    if (email && email.includes('@') && !recipients.includes(email)) {
      setRecipients(prev => [...prev, email])
      setRecipientInput('')
    }
  }

  const removeRecipient = (email: string) => {
    setRecipients(prev => prev.filter(r => r !== email))
  }

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' || e.key === ',') {
      e.preventDefault()
      addRecipient()
    }
  }

  const isSending = sendingStatus === 'Sending...'

  return (
    <div className="rounded-lg border border-border bg-card p-5 space-y-4">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <RiDraftLine className="w-4 h-4 text-accent" />
          <h4 className="font-medium text-sm">{draft?.draft_name ?? `Draft ${index + 1}`}</h4>
        </div>
        <div className="flex items-center gap-2">
          {draft?.tone && <TagChip text={draft.tone} />}
          <StatusBadge status={sendingStatus} />
        </div>
      </div>

      <div className="space-y-1">
        <label className="text-xs text-muted-foreground tracking-wide uppercase">Subject Line</label>
        <input
          type="text"
          value={editSubject}
          onChange={e => setEditSubject(e.target.value)}
          className="w-full bg-secondary/50 border border-border rounded-md px-3 py-2 text-sm focus:outline-none focus:ring-1 focus:ring-accent"
        />
      </div>

      <div className="space-y-1">
        <label className="text-xs text-muted-foreground tracking-wide uppercase">Body</label>
        <textarea
          value={editBody}
          onChange={e => setEditBody(e.target.value)}
          rows={8}
          className="w-full bg-secondary/50 border border-border rounded-md px-3 py-2 text-sm leading-relaxed focus:outline-none focus:ring-1 focus:ring-accent resize-y font-sans"
        />
      </div>

      {draft?.cta_text && (
        <div className="flex items-center gap-2">
          <span className="text-xs text-muted-foreground uppercase tracking-wide">CTA:</span>
          <span className="text-sm font-medium text-accent">{draft.cta_text}</span>
        </div>
      )}

      <div className="space-y-2 border-t border-border pt-4">
        <label className="text-xs text-muted-foreground tracking-wide uppercase">Recipients</label>
        <div className="flex flex-wrap gap-1.5 mb-2">
          {recipients.map(email => (
            <span key={email} className="inline-flex items-center gap-1 px-2 py-0.5 bg-secondary rounded-md text-xs">
              {email}
              <button onClick={() => removeRecipient(email)} className="hover:text-red-400 transition-colors">
                <FiX className="w-3 h-3" />
              </button>
            </span>
          ))}
        </div>
        <div className="flex gap-2">
          <input
            type="email"
            placeholder="Enter email address..."
            value={recipientInput}
            onChange={e => setRecipientInput(e.target.value)}
            onKeyDown={handleKeyDown}
            className="flex-1 bg-secondary/50 border border-border rounded-md px-3 py-2 text-sm focus:outline-none focus:ring-1 focus:ring-accent"
          />
          <button onClick={addRecipient} className="px-3 py-2 bg-secondary hover:bg-secondary/80 rounded-md text-sm transition-colors">
            Add
          </button>
        </div>
      </div>

      <div className="flex items-center gap-3 pt-2">
        <button
          onClick={() => onSend(editSubject, editBody, recipients.join(', '))}
          disabled={isSending || recipients.length === 0}
          className="inline-flex items-center gap-2 px-4 py-2 bg-accent text-accent-foreground rounded-md text-sm font-medium hover:bg-accent/90 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
        >
          {isSending ? (
            <>
              <FiLoader className="w-4 h-4 animate-spin" />
              Sending...
            </>
          ) : (
            <>
              <BiLogoGmail className="w-4 h-4" />
              Send via Gmail
            </>
          )}
        </button>
        <CopyButton text={`Subject: ${editSubject}\n\n${editBody}`} label="Copy" />
      </div>
    </div>
  )
}

// ============================================================
// MAIN PAGE
// ============================================================

export default function Page() {
  // App state
  const [view, setView] = useState<AppView>('welcome')
  const [activeTab, setActiveTab] = useState<ContentTab>('blog')
  const [sidebarOpen, setSidebarOpen] = useState(true)
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false)

  // Data state
  const [contentSuite, setContentSuite] = useState<ContentSuite | null>(null)
  const [campaigns, setCampaigns] = useState<CampaignRecord[]>([])
  const [activeCampaignId, setActiveCampaignId] = useState<string | null>(null)

  // Form state
  const [formData, setFormData] = useState<CampaignFormData>({
    campaignGoal: '',
    brandGuidelines: '',
    targetAudience: '',
    productInfo: '',
    platforms: [],
  })

  // UI state
  const [loading, setLoading] = useState(false)
  const [activeAgentId, setActiveAgentId] = useState<string | null>(null)
  const [notifications, setNotifications] = useState<NotificationItem[]>([])
  const [emailStatuses, setEmailStatuses] = useState<Record<number, string>>({})
  const [sampleMode, setSampleMode] = useState(false)

  // Load campaigns from localStorage
  useEffect(() => {
    try {
      const stored = localStorage.getItem('salesforge_campaigns')
      if (stored) {
        setCampaigns(JSON.parse(stored))
      }
    } catch { /* ignore */ }
  }, [])

  // Save campaigns to localStorage
  const saveCampaigns = useCallback((updated: CampaignRecord[]) => {
    setCampaigns(updated)
    try {
      localStorage.setItem('salesforge_campaigns', JSON.stringify(updated))
    } catch { /* ignore */ }
  }, [])

  // Notifications
  const addNotification = useCallback((type: NotificationItem['type'], message: string) => {
    const id = generateId()
    setNotifications(prev => [...prev, { id, type, message }])
    setTimeout(() => {
      setNotifications(prev => prev.filter(n => n.id !== id))
    }, 4000)
  }, [])

  const dismissNotification = useCallback((id: string) => {
    setNotifications(prev => prev.filter(n => n.id !== id))
  }, [])

  // Toggle platform
  const togglePlatform = (platform: string) => {
    setFormData(prev => ({
      ...prev,
      platforms: prev.platforms.includes(platform)
        ? prev.platforms.filter(p => p !== platform)
        : [...prev.platforms, platform],
    }))
  }

  // Sample mode effect
  useEffect(() => {
    if (sampleMode) {
      setFormData(SAMPLE_FORM)
      setContentSuite(SAMPLE_CONTENT)
      setView('content')
      setEmailStatuses({})
    } else {
      if (activeCampaignId) {
        const found = campaigns.find(c => c.id === activeCampaignId)
        if (found) {
          setContentSuite(found.content)
          setFormData(found.formData)
          setView('content')
          return
        }
      }
      setFormData({ campaignGoal: '', brandGuidelines: '', targetAudience: '', productInfo: '', platforms: [] })
      setContentSuite(null)
      setView('welcome')
      setEmailStatuses({})
    }
  }, [sampleMode]) // eslint-disable-line react-hooks/exhaustive-deps

  // New campaign
  const handleNewCampaign = () => {
    setSampleMode(false)
    setActiveCampaignId(null)
    setFormData({ campaignGoal: '', brandGuidelines: '', targetAudience: '', productInfo: '', platforms: [] })
    setContentSuite(null)
    setEmailStatuses({})
    setView('form')
    setMobileSidebarOpen(false)
  }

  // Load campaign
  const handleLoadCampaign = (campaign: CampaignRecord) => {
    setSampleMode(false)
    setActiveCampaignId(campaign.id)
    setFormData(campaign.formData)
    setContentSuite(campaign.content)
    setEmailStatuses({})
    setView('content')
    setActiveTab('blog')
    setMobileSidebarOpen(false)
  }

  // Generate content
  const handleGenerate = async () => {
    if (!formData.campaignGoal.trim()) {
      addNotification('error', 'Please enter a campaign goal.')
      return
    }
    setLoading(true)
    setActiveAgentId(MANAGER_AGENT_ID)
    setView('content')
    setContentSuite(null)
    setEmailStatuses({})

    try {
      const message = `Campaign Goal: ${formData.campaignGoal}\n\nBrand Guidelines: ${formData.brandGuidelines}\n\nTarget Audience: ${formData.targetAudience}\n\nProduct/Service Info: ${formData.productInfo}\n\nPreferred Platforms: ${formData.platforms.join(', ')}`
      const result = await callAIAgent(message, MANAGER_AGENT_ID)

      if (result.success) {
        const suite = extractContentSuite(result)
        setContentSuite(suite)

        const newCampaign: CampaignRecord = {
          id: generateId(),
          name: formData.campaignGoal.substring(0, 60),
          createdAt: new Date().toISOString(),
          status: 'generated',
          formData: { ...formData },
          content: suite,
        }
        setActiveCampaignId(newCampaign.id)
        saveCampaigns([newCampaign, ...campaigns])
        addNotification('success', 'Content suite generated successfully.')
      } else {
        addNotification('error', result?.error ?? 'Failed to generate content. Please try again.')
      }
    } catch (err: any) {
      addNotification('error', err?.message ?? 'An unexpected error occurred.')
    } finally {
      setLoading(false)
      setActiveAgentId(null)
    }
  }

  // Send email
  const handleSendEmail = async (draftIndex: number, subject: string, body: string, recipients: string) => {
    if (!recipients.trim()) {
      addNotification('error', 'Please add at least one recipient.')
      return
    }
    setEmailStatuses(prev => ({ ...prev, [draftIndex]: 'Sending...' }))
    setActiveAgentId(EMAIL_SENDER_AGENT_ID)

    try {
      const emailMessage = `Send this email:\n\nRecipient: ${recipients}\nSubject: ${subject}\nBody: ${body}`
      const result = await callAIAgent(emailMessage, EMAIL_SENDER_AGENT_ID)

      if (result.success) {
        setEmailStatuses(prev => ({ ...prev, [draftIndex]: 'Sent' }))
        addNotification('success', `Email sent successfully to ${recipients}`)

        if (activeCampaignId) {
          const updated = campaigns.map(c =>
            c.id === activeCampaignId ? { ...c, status: 'emails_sent' as const } : c
          )
          saveCampaigns(updated)
        }
      } else {
        setEmailStatuses(prev => ({ ...prev, [draftIndex]: 'Error' }))
        addNotification('error', result?.error ?? 'Failed to send email.')
      }
    } catch (err: any) {
      setEmailStatuses(prev => ({ ...prev, [draftIndex]: 'Error' }))
      addNotification('error', err?.message ?? 'Failed to send email.')
    } finally {
      setActiveAgentId(null)
    }
  }

  // Delete campaign
  const handleDeleteCampaign = (id: string) => {
    const updated = campaigns.filter(c => c.id !== id)
    saveCampaigns(updated)
    if (activeCampaignId === id) {
      setActiveCampaignId(null)
      setContentSuite(null)
      setView('welcome')
    }
  }

  // ============================================================
  // RENDER: SIDEBAR
  // ============================================================

  const sidebarContent = (
    <div className="flex flex-col h-full">
      {/* Logo */}
      <div className="px-5 py-6 border-b border-border">
        <h1 className="text-xl font-serif font-semibold tracking-wide">SalesForge AI</h1>
        <p className="text-xs text-muted-foreground mt-1 tracking-wide">Multi-Channel Campaign Engine</p>
      </div>

      {/* New Campaign */}
      <div className="px-4 py-4">
        <button
          onClick={handleNewCampaign}
          className="w-full flex items-center justify-center gap-2 px-4 py-2.5 bg-accent text-accent-foreground rounded-lg text-sm font-medium hover:bg-accent/90 transition-colors"
        >
          <HiPlus className="w-4 h-4" />
          New Campaign
        </button>
      </div>

      {/* Campaign History */}
      <div className="flex-1 overflow-y-auto px-4 pb-4">
        <h3 className="text-xs font-medium tracking-wider uppercase text-muted-foreground mb-3 px-1">Campaign History</h3>
        {campaigns.length === 0 ? (
          <p className="text-xs text-muted-foreground px-1">No campaigns yet. Start by creating a new campaign.</p>
        ) : (
          <div className="space-y-1.5">
            {campaigns.map(c => (
              <div
                key={c.id}
                className={`group p-3 rounded-lg cursor-pointer transition-all border ${activeCampaignId === c.id ? 'bg-secondary border-accent/30' : 'border-transparent hover:bg-secondary/50 hover:border-border'}`}
              >
                <div className="flex items-start justify-between" onClick={() => handleLoadCampaign(c)}>
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-medium truncate">{c.name}</p>
                    <div className="flex items-center gap-2 mt-1">
                      <span className="text-xs text-muted-foreground">
                        {new Date(c.createdAt).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}
                      </span>
                      <StatusBadge status={c.status} />
                    </div>
                  </div>
                  <button
                    onClick={e => { e.stopPropagation(); handleDeleteCampaign(c.id) }}
                    className="opacity-0 group-hover:opacity-100 p-1 rounded hover:bg-destructive/20 text-muted-foreground hover:text-red-400 transition-all"
                    title="Delete campaign"
                  >
                    <HiXMark className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Agent Info */}
      <div className="px-4 pb-4">
        <AgentInfoPanel activeAgentId={activeAgentId} />
      </div>
    </div>
  )

  // ============================================================
  // RENDER: CONTENT TABS
  // ============================================================

  const contentTabs: { key: ContentTab; label: string; icon: React.ReactNode }[] = [
    { key: 'blog', label: 'Blog Post', icon: <HiDocumentText className="w-4 h-4" /> },
    { key: 'social', label: 'Social Content', icon: <HiChatBubbleLeftRight className="w-4 h-4" /> },
    { key: 'email', label: 'Email Drafts', icon: <HiEnvelope className="w-4 h-4" /> },
    { key: 'seo', label: 'SEO Copy', icon: <HiMagnifyingGlass className="w-4 h-4" /> },
  ]

  // ============================================================
  // RENDER: BLOG TAB
  // ============================================================

  const renderBlogTab = () => {
    const blog = contentSuite?.blog_content
    if (!blog) return <p className="text-sm text-muted-foreground p-4">No blog content generated yet.</p>

    const fullBlogText = [
      blog.blog_title ? `# ${blog.blog_title}` : '',
      blog.introduction ?? '',
      ...(Array.isArray(blog.sections) ? blog.sections.map(s => `## ${s?.heading ?? ''}\n${s?.content ?? ''}`) : []),
      blog.conclusion ?? '',
    ].filter(Boolean).join('\n\n')

    return (
      <div className="space-y-6">
        <div className="flex items-start justify-between gap-4">
          <h2 className="text-2xl font-serif font-semibold leading-tight">{blog.blog_title ?? 'Untitled Blog Post'}</h2>
          <CopyButton text={fullBlogText} label="Copy All" />
        </div>

        {blog.introduction && (
          <div className="rounded-lg bg-secondary/30 border border-border p-5">
            <p className="text-sm leading-relaxed text-foreground/90">{blog.introduction}</p>
          </div>
        )}

        {Array.isArray(blog.sections) && blog.sections.map((section, i) => (
          <div key={i} className="space-y-2">
            <h3 className="text-lg font-serif font-medium">{section?.heading ?? ''}</h3>
            <div className="text-sm leading-relaxed text-foreground/85">
              {renderMarkdown(section?.content ?? '')}
            </div>
          </div>
        ))}

        {blog.conclusion && (
          <div className="space-y-2 border-t border-border pt-5">
            <h3 className="text-sm font-medium uppercase tracking-wider text-muted-foreground">Conclusion</h3>
            <div className="text-sm leading-relaxed text-foreground/85">
              {renderMarkdown(blog.conclusion)}
            </div>
          </div>
        )}
      </div>
    )
  }

  // ============================================================
  // RENDER: SOCIAL TAB
  // ============================================================

  const renderSocialTab = () => {
    const social = contentSuite?.social_content
    if (!social) return <p className="text-sm text-muted-foreground p-4">No social content generated yet.</p>

    return (
      <div className="space-y-6">
        {/* LinkedIn */}
        {social.linkedin_post && (
          <div className="rounded-lg border border-border bg-card p-5 space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <FiLinkedin className="w-4 h-4 text-blue-400" />
                <h4 className="font-medium text-sm">LinkedIn</h4>
              </div>
              <CopyButton text={`${social.linkedin_post?.content ?? ''}\n\n${Array.isArray(social.linkedin_post?.hashtags) ? social.linkedin_post.hashtags.join(' ') : ''}`} label="Copy" />
            </div>
            <div className="text-sm leading-relaxed whitespace-pre-wrap text-foreground/90">
              {social.linkedin_post?.content ?? ''}
            </div>
            {Array.isArray(social.linkedin_post?.hashtags) && social.linkedin_post.hashtags.length > 0 && (
              <div className="flex flex-wrap gap-1.5">
                {social.linkedin_post.hashtags.map((tag, i) => (
                  <span key={i} className="text-xs text-accent">{tag}</span>
                ))}
              </div>
            )}
            {social.linkedin_post?.posting_tip && (
              <div className="flex items-start gap-2 bg-secondary/30 rounded-md p-3 mt-2">
                <FiInfo className="w-4 h-4 text-muted-foreground flex-shrink-0 mt-0.5" />
                <p className="text-xs text-muted-foreground leading-relaxed">{social.linkedin_post.posting_tip}</p>
              </div>
            )}
          </div>
        )}

        {/* Twitter/X */}
        {Array.isArray(social.twitter_posts) && social.twitter_posts.length > 0 && (
          <div className="space-y-3">
            <div className="flex items-center gap-2">
              <FiTwitter className="w-4 h-4 text-foreground" />
              <h4 className="font-medium text-sm">Twitter / X</h4>
            </div>
            <div className="grid grid-cols-1 gap-3">
              {social.twitter_posts.map((tweet, i) => (
                <div key={i} className="rounded-lg border border-border bg-card p-4 space-y-2">
                  <div className="flex items-start justify-between gap-3">
                    <p className="text-sm leading-relaxed flex-1">{tweet?.content ?? ''}</p>
                    <CopyButton text={`${tweet?.content ?? ''} ${Array.isArray(tweet?.hashtags) ? tweet.hashtags.join(' ') : ''}`} />
                  </div>
                  {Array.isArray(tweet?.hashtags) && tweet.hashtags.length > 0 && (
                    <div className="flex flex-wrap gap-1.5">
                      {tweet.hashtags.map((tag, j) => (
                        <span key={j} className="text-xs text-accent">{tag}</span>
                      ))}
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Instagram */}
        {social.instagram_caption && (
          <div className="rounded-lg border border-border bg-card p-5 space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <FiInstagram className="w-4 h-4 text-pink-400" />
                <h4 className="font-medium text-sm">Instagram</h4>
              </div>
              <CopyButton text={`${social.instagram_caption?.content ?? ''}\n\n${Array.isArray(social.instagram_caption?.hashtags) ? social.instagram_caption.hashtags.join(' ') : ''}`} label="Copy" />
            </div>
            <div className="text-sm leading-relaxed whitespace-pre-wrap text-foreground/90">
              {social.instagram_caption?.content ?? ''}
            </div>
            {Array.isArray(social.instagram_caption?.hashtags) && social.instagram_caption.hashtags.length > 0 && (
              <div className="flex flex-wrap gap-1.5">
                {social.instagram_caption.hashtags.map((tag, i) => (
                  <span key={i} className="text-xs text-accent">{tag}</span>
                ))}
              </div>
            )}
            {social.instagram_caption?.posting_tip && (
              <div className="flex items-start gap-2 bg-secondary/30 rounded-md p-3 mt-2">
                <FiInfo className="w-4 h-4 text-muted-foreground flex-shrink-0 mt-0.5" />
                <p className="text-xs text-muted-foreground leading-relaxed">{social.instagram_caption.posting_tip}</p>
              </div>
            )}
          </div>
        )}
      </div>
    )
  }

  // ============================================================
  // RENDER: EMAIL TAB
  // ============================================================

  const renderEmailTab = () => {
    const drafts = contentSuite?.email_drafts
    if (!Array.isArray(drafts) || drafts.length === 0) {
      return <p className="text-sm text-muted-foreground p-4">No email drafts generated yet.</p>
    }
    return (
      <div className="space-y-5">
        {drafts.map((draft, i) => (
          <EmailDraftCard
            key={i}
            draft={draft}
            index={i}
            onSend={(subject, body, recipients) => handleSendEmail(i, subject, body, recipients)}
            sendingStatus={emailStatuses[i] ?? 'Draft'}
            activeAgentId={activeAgentId}
          />
        ))}
      </div>
    )
  }

  // ============================================================
  // RENDER: SEO TAB
  // ============================================================

  const renderSeoTab = () => {
    const blog = contentSuite?.blog_content
    if (!blog) return <p className="text-sm text-muted-foreground p-4">No SEO data generated yet.</p>

    return (
      <div className="space-y-6">
        {/* Keywords */}
        {Array.isArray(blog.keywords) && blog.keywords.length > 0 && (
          <div className="rounded-lg border border-border bg-card p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h4 className="font-medium text-sm">Target Keywords</h4>
              <CopyButton text={blog.keywords.join(', ')} label="Copy" />
            </div>
            <div className="flex flex-wrap gap-2">
              {blog.keywords.map((kw, i) => <TagChip key={i} text={kw} />)}
            </div>
          </div>
        )}

        {/* Meta Title */}
        {blog.meta_title && (
          <div className="rounded-lg border border-border bg-card p-5 space-y-2">
            <div className="flex items-center justify-between">
              <h4 className="font-medium text-sm">Meta Title</h4>
              <CopyButton text={blog.meta_title} label="Copy" />
            </div>
            <p className="text-sm bg-secondary/30 rounded-md px-3 py-2 font-mono">{blog.meta_title}</p>
            <p className="text-xs text-muted-foreground">{blog.meta_title.length} characters</p>
          </div>
        )}

        {/* Meta Description */}
        {blog.meta_description && (
          <div className="rounded-lg border border-border bg-card p-5 space-y-2">
            <div className="flex items-center justify-between">
              <h4 className="font-medium text-sm">Meta Description</h4>
              <CopyButton text={blog.meta_description} label="Copy" />
            </div>
            <p className="text-sm bg-secondary/30 rounded-md px-3 py-2 leading-relaxed">{blog.meta_description}</p>
            <p className="text-xs text-muted-foreground">{blog.meta_description.length} characters</p>
          </div>
        )}

        {/* Headline Variations */}
        {Array.isArray(blog.headline_variations) && blog.headline_variations.length > 0 && (
          <div className="rounded-lg border border-border bg-card p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h4 className="font-medium text-sm">Headline Variations</h4>
              <CopyButton text={blog.headline_variations.join('\n')} label="Copy All" />
            </div>
            <div className="space-y-2">
              {blog.headline_variations.map((h, i) => (
                <div key={i} className="flex items-center justify-between gap-3 bg-secondary/20 rounded-md px-3 py-2">
                  <p className="text-sm flex-1">{h}</p>
                  <CopyButton text={h} />
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    )
  }

  // ============================================================
  // RENDER: MAIN
  // ============================================================

  return (
    <ErrorBoundary>
      <div className="min-h-screen bg-background text-foreground flex">
        {/* Mobile sidebar overlay */}
        {mobileSidebarOpen && (
          <div className="fixed inset-0 bg-black/50 z-40 lg:hidden" onClick={() => setMobileSidebarOpen(false)} />
        )}

        {/* Sidebar */}
        <aside className={`fixed lg:static inset-y-0 left-0 z-50 w-[280px] bg-card border-r border-border flex-shrink-0 transition-transform duration-200 ${mobileSidebarOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'}`}>
          <div className="absolute top-4 right-4 lg:hidden">
            <button onClick={() => setMobileSidebarOpen(false)} className="p-1 rounded-md hover:bg-secondary transition-colors">
              <HiXMark className="w-5 h-5" />
            </button>
          </div>
          {sidebarContent}
        </aside>

        {/* Main Content */}
        <main className="flex-1 min-w-0 flex flex-col">
          {/* Header */}
          <header className="sticky top-0 z-30 bg-background/80 backdrop-blur-sm border-b border-border px-4 lg:px-8 py-3 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <button onClick={() => setMobileSidebarOpen(true)} className="lg:hidden p-1.5 rounded-md hover:bg-secondary transition-colors">
                <HiBars3 className="w-5 h-5" />
              </button>
              <div>
                <h2 className="text-sm font-medium">
                  {view === 'welcome' && 'Dashboard'}
                  {view === 'form' && 'New Campaign'}
                  {view === 'content' && (activeCampaignId ? formData.campaignGoal.substring(0, 50) : 'Content Suite')}
                </h2>
              </div>
            </div>
            <div className="flex items-center gap-3">
              {/* Sample Data Toggle */}
              <label className="flex items-center gap-2 cursor-pointer">
                <span className="text-xs text-muted-foreground">Sample Data</span>
                <button
                  onClick={() => setSampleMode(!sampleMode)}
                  className={`relative w-9 h-5 rounded-full transition-colors ${sampleMode ? 'bg-accent' : 'bg-secondary'}`}
                >
                  <div className={`absolute top-0.5 left-0.5 w-4 h-4 rounded-full bg-foreground transition-transform ${sampleMode ? 'translate-x-4' : 'translate-x-0'}`} />
                </button>
              </label>
            </div>
          </header>

          {/* Content Area */}
          <div className="flex-1 overflow-y-auto px-4 lg:px-8 py-6">
            <NotificationBar notifications={notifications} onDismiss={dismissNotification} />

            {/* WELCOME VIEW */}
            {view === 'welcome' && (
              <div className="max-w-2xl mx-auto mt-16 text-center space-y-8">
                <div className="space-y-3">
                  <h1 className="text-4xl font-serif font-semibold tracking-wide">SalesForge AI</h1>
                  <p className="text-muted-foreground leading-relaxed max-w-lg mx-auto">
                    Generate comprehensive multi-channel marketing campaigns with AI. Create blog posts, social media content, email drafts, and SEO copy -- all from a single brief.
                  </p>
                </div>
                <button
                  onClick={handleNewCampaign}
                  className="inline-flex items-center gap-2 px-6 py-3 bg-accent text-accent-foreground rounded-lg text-sm font-medium hover:bg-accent/90 transition-colors"
                >
                  <HiPlus className="w-4 h-4" />
                  Create Your First Campaign
                </button>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mt-12">
                  <div className="p-5 rounded-lg bg-card border border-border space-y-2">
                    <HiDocumentText className="w-6 h-6 text-accent" />
                    <h3 className="text-sm font-medium">Blog & SEO</h3>
                    <p className="text-xs text-muted-foreground leading-relaxed">Full blog posts with meta titles, descriptions, keywords, and headline variations.</p>
                  </div>
                  <div className="p-5 rounded-lg bg-card border border-border space-y-2">
                    <HiChatBubbleLeftRight className="w-6 h-6 text-accent" />
                    <h3 className="text-sm font-medium">Social Media</h3>
                    <p className="text-xs text-muted-foreground leading-relaxed">Platform-specific posts for LinkedIn, Twitter/X, and Instagram with hashtags and tips.</p>
                  </div>
                  <div className="p-5 rounded-lg bg-card border border-border space-y-2">
                    <HiEnvelope className="w-6 h-6 text-accent" />
                    <h3 className="text-sm font-medium">Email Drafts</h3>
                    <p className="text-xs text-muted-foreground leading-relaxed">Ready-to-send email drafts with subject lines, CTAs, and direct Gmail integration.</p>
                  </div>
                </div>
              </div>
            )}

            {/* FORM VIEW */}
            {view === 'form' && (
              <div className="max-w-2xl mx-auto space-y-6">
                <div className="space-y-1">
                  <h2 className="text-2xl font-serif font-semibold">Campaign Brief</h2>
                  <p className="text-sm text-muted-foreground">Provide details about your campaign. The more context you give, the better the output.</p>
                </div>

                <div className="space-y-5 rounded-lg bg-card border border-border p-6">
                  {/* Campaign Goal */}
                  <div className="space-y-1.5">
                    <label className="text-xs font-medium tracking-wider uppercase text-muted-foreground">Campaign Goal *</label>
                    <input
                      type="text"
                      placeholder="e.g., Launch awareness campaign for new product targeting enterprise buyers"
                      value={formData.campaignGoal}
                      onChange={e => setFormData(prev => ({ ...prev, campaignGoal: e.target.value }))}
                      className="w-full bg-background border border-border rounded-lg px-4 py-2.5 text-sm focus:outline-none focus:ring-1 focus:ring-accent placeholder:text-muted-foreground/50"
                    />
                  </div>

                  {/* Brand Guidelines */}
                  <div className="space-y-1.5">
                    <label className="text-xs font-medium tracking-wider uppercase text-muted-foreground">Brand Guidelines</label>
                    <textarea
                      placeholder="Voice, tone, dos and don'ts..."
                      value={formData.brandGuidelines}
                      onChange={e => setFormData(prev => ({ ...prev, brandGuidelines: e.target.value }))}
                      rows={3}
                      className="w-full bg-background border border-border rounded-lg px-4 py-2.5 text-sm leading-relaxed focus:outline-none focus:ring-1 focus:ring-accent resize-y placeholder:text-muted-foreground/50"
                    />
                  </div>

                  {/* Target Audience */}
                  <div className="space-y-1.5">
                    <label className="text-xs font-medium tracking-wider uppercase text-muted-foreground">Target Audience</label>
                    <textarea
                      placeholder="Demographics, pain points, decision-making factors..."
                      value={formData.targetAudience}
                      onChange={e => setFormData(prev => ({ ...prev, targetAudience: e.target.value }))}
                      rows={3}
                      className="w-full bg-background border border-border rounded-lg px-4 py-2.5 text-sm leading-relaxed focus:outline-none focus:ring-1 focus:ring-accent resize-y placeholder:text-muted-foreground/50"
                    />
                  </div>

                  {/* Product/Service Info */}
                  <div className="space-y-1.5">
                    <label className="text-xs font-medium tracking-wider uppercase text-muted-foreground">Product / Service Info</label>
                    <textarea
                      placeholder="Key features, differentiators, pricing, value proposition..."
                      value={formData.productInfo}
                      onChange={e => setFormData(prev => ({ ...prev, productInfo: e.target.value }))}
                      rows={3}
                      className="w-full bg-background border border-border rounded-lg px-4 py-2.5 text-sm leading-relaxed focus:outline-none focus:ring-1 focus:ring-accent resize-y placeholder:text-muted-foreground/50"
                    />
                  </div>

                  {/* Platforms */}
                  <div className="space-y-2">
                    <label className="text-xs font-medium tracking-wider uppercase text-muted-foreground">Preferred Platforms</label>
                    <div className="flex flex-wrap gap-x-6 gap-y-2">
                      {['LinkedIn', 'Twitter/X', 'Instagram', 'Blog', 'Email'].map(p => (
                        <PlatformCheckbox
                          key={p}
                          label={p}
                          checked={formData.platforms.includes(p)}
                          onChange={() => togglePlatform(p)}
                        />
                      ))}
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-3">
                  <button
                    onClick={handleGenerate}
                    disabled={loading || !formData.campaignGoal.trim()}
                    className="inline-flex items-center gap-2 px-6 py-2.5 bg-accent text-accent-foreground rounded-lg text-sm font-medium hover:bg-accent/90 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    {loading ? (
                      <>
                        <FiLoader className="w-4 h-4 animate-spin" />
                        Generating...
                      </>
                    ) : (
                      <>
                        <RiSparklingLine className="w-4 h-4" />
                        Generate Content Suite
                      </>
                    )}
                  </button>
                  <button
                    onClick={() => setView('welcome')}
                    className="px-4 py-2.5 text-sm text-muted-foreground hover:text-foreground transition-colors"
                  >
                    Cancel
                  </button>
                </div>
              </div>
            )}

            {/* CONTENT VIEW */}
            {view === 'content' && (
              <div className="max-w-4xl mx-auto space-y-6">
                {/* Campaign Summary */}
                {contentSuite?.campaign_summary && !loading && (
                  <div className="rounded-lg bg-card border border-border p-5 space-y-2">
                    <div className="flex items-center justify-between">
                      <h3 className="text-xs font-medium tracking-wider uppercase text-muted-foreground">Campaign Summary</h3>
                      <CopyButton text={contentSuite.campaign_summary} label="Copy" />
                    </div>
                    <div className="text-sm leading-relaxed text-foreground/85">
                      {renderMarkdown(contentSuite.campaign_summary)}
                    </div>
                  </div>
                )}

                {/* Loading State */}
                {loading && <SkeletonLoader />}

                {/* Tabs */}
                {!loading && contentSuite && (
                  <>
                    <div className="flex items-center gap-1 border-b border-border overflow-x-auto">
                      {contentTabs.map(tab => (
                        <button
                          key={tab.key}
                          onClick={() => setActiveTab(tab.key)}
                          className={`flex items-center gap-2 px-4 py-2.5 text-sm font-medium border-b-2 transition-colors whitespace-nowrap ${activeTab === tab.key ? 'border-accent text-foreground' : 'border-transparent text-muted-foreground hover:text-foreground hover:border-border'}`}
                        >
                          {tab.icon}
                          {tab.label}
                        </button>
                      ))}
                    </div>

                    <div className="py-2">
                      {activeTab === 'blog' && renderBlogTab()}
                      {activeTab === 'social' && renderSocialTab()}
                      {activeTab === 'email' && renderEmailTab()}
                      {activeTab === 'seo' && renderSeoTab()}
                    </div>
                  </>
                )}

                {/* No content yet and not loading */}
                {!loading && !contentSuite && view === 'content' && (
                  <div className="text-center py-16 space-y-4">
                    <p className="text-sm text-muted-foreground">No content generated yet.</p>
                    <button
                      onClick={() => setView('form')}
                      className="inline-flex items-center gap-2 px-4 py-2 bg-accent text-accent-foreground rounded-lg text-sm font-medium hover:bg-accent/90 transition-colors"
                    >
                      <HiChevronRight className="w-4 h-4" />
                      Go to Campaign Brief
                    </button>
                  </div>
                )}

                {/* Edit Brief link when content is showing */}
                {!loading && contentSuite && (
                  <div className="border-t border-border pt-4 flex items-center gap-3">
                    <button
                      onClick={() => setView('form')}
                      className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground transition-colors"
                    >
                      <FiEdit3 className="w-3.5 h-3.5" />
                      Edit Campaign Brief
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>
        </main>
      </div>
    </ErrorBoundary>
  )
}
