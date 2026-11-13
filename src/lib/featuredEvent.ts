import { useEffect, useState } from 'react'
import { featuredEvent, gallery } from '../data/content'
import { formatEventDate, hasEnded, type IsfEvent } from './upcoming'

/* ---------------------------------------------------------------------
 *  THE FEATURED EVENT — the one with open registration, shown in the
 *  banner across the top of every page and as a live link on its card.
 *
 *  WHAT YOU EDIT WHEN A NEW EVENT OPENS FOR REGISTRATION
 *  -----------------------------------------------------
 *  Two lines in content.ts: `href` (the Eventbrite link) and `title`
 *  (copied exactly from an event in gallery.upcoming). That is all.
 *
 *  THERE IS NO "HIDE AFTER" DATE ANY MORE, ON PURPOSE
 *  --------------------------------------------------
 *  There used to be one, typed by hand. Which meant the same event had
 *  its date written down twice, in two places, and nothing forced them
 *  to agree. Change the event's date and forget the other one, and the
 *  banner outlives the event, sending students to a car park on the
 *  wrong evening. That is not a hypothetical: the pool party banner and
 *  the pool party card were already drifting apart.
 *
 *  So the banner now expires WITH its event, because it reads that
 *  event's own dates. One date, one place, no way to disagree.
 *
 *  A TITLE THAT MATCHES NOTHING SHOWS NOTHING
 *  ------------------------------------------
 *  If `title` does not name a real event, there is no banner at all.
 *  A typo therefore fails loudly and visibly, rather than producing a
 *  banner advertising an event the site does not list.
 *
 *  WHY THE BROWSER DECIDES THIS AT ALL
 *  -----------------------------------
 *  The site is static files on GitHub Pages. No server runs anywhere to
 *  check the time and send a different page, so the only clock available
 *  is the visitor's own. Fine here: the worst case is somebody with a
 *  wrong laptop clock sees a banner an hour late. It would NOT be fine
 *  for hiding a price or gating access, because a visitor can set their
 *  clock to anything. Never enforce a rule with a clock you don't own.
 * ------------------------------------------------------------------- */

const CHECK_EVERY_MS = 60_000

export interface LiveFeature {
  href: string
  /** true = Eventbrite, open in a new tab. false = a route on this site. */
  external: boolean
  /** true when several events share the slot, so no single card is 'the' one. */
  group: boolean
  title: string
  tag: string
  ctaLabel: string
  /** The matching entry from gallery.upcoming. */
  event: IsfEvent
  /** Generated from that event's dates, never typed by hand. */
  date: string
  banner: { eyebrow: string; title: string; detail: string; cta: string }
}

/**
 * Exported, and takes `now` as an argument, so the banner's behaviour can
 * be checked at any moment in history without waiting for that date to
 * arrive. A function that reads the clock itself can only be tested by
 * changing the computer's clock, which nobody ever does.
 */
export function currentFeature(now: number = Date.now()): LiveFeature | null {
  if (!featuredEvent.title) return null // the manual off switch

  const all = gallery.upcoming as IsfEvent[]
  const openNow = all
    .filter((e) => e.href && !hasEnded(e, now))
    .slice()
    .sort((a, b) => a.starts.localeCompare(b.starts))

  /* THREE WAYS TO CHOOSE WHAT THE BANNER SHOUTS ABOUT
     -------------------------------------------------
     'auto'  the soonest event that is open for registration. This is the
             default, and it needs no maintenance: as each event passes,
             the banner moves itself on to the next one. Nobody has to
             remember to come back and change a name.

     '*'     several at once. A banner carries one link, so when two nights
             run in parallel it points at the events page instead and lets
             the visitor pick, rather than guessing and being wrong for
             half of them.

     a title names one specific event, for when you want to push something
             that is not simply the next one up. */
  const isAuto = featuredEvent.title === 'auto'
  const isGroup = featuredEvent.title === '*'

  const event = isAuto || isGroup
    ? openNow[0]
    : all.find((e) => e.title === featuredEvent.title)

  if (!event) return null // nothing to feature: show nothing rather than something wrong
  if (!event.href) return null // registration isn't open yet
  if (hasEnded(event, now)) return null

  /* Group mode only earns its keep while more than one event is actually
     open. Once the others have passed, fall back to linking straight to the
     survivor's page: one fewer click for the same result. */
  const asGroup = isGroup && openNow.length > 1

  const date = formatEventDate(event.starts, event.ends)
  const web = /^https?:/i.test(event.href)

  /* In auto mode the banner's words come from the event, so there is
     nothing to keep in step by hand. A fixed title is still honoured when
     one specific event has been named. */
  const bannerTitle = isAuto || isGroup ? event.title : featuredEvent.banner.title
  const note = isAuto || isGroup ? event.bannerNote : featuredEvent.banner.note

  return {
    /* The link comes from the EVENT, so the banner and that event's card
       can never point at two different Eventbrite pages.

       Two cases send people to the events page instead: group mode, and an
       sms: or tel: RSVP, which does nothing at all on a desktop browser.
       A banner has to work on whatever device the reader happens to hold. */
    href: asGroup || !web ? '/events#upcoming' : event.href,
    external: !asGroup && web,
    group: asGroup,
    title: event.title,
    tag: featuredEvent.tag,
    ctaLabel: event.ctaLabel ?? 'Register on Eventbrite',
    event,
    date,
    banner: {
      eyebrow: featuredEvent.banner.eyebrow,
      title: bannerTitle,
      // The date half is generated; the note is the only part Carol writes.
      detail: note ? `${date} · ${note}` : date,
      cta: asGroup ? 'See both events' : featuredEvent.banner.cta,
    },
  }
}

export function useFeaturedEvent(): LiveFeature | null {
  const [live, setLive] = useState<LiveFeature | null>(currentFeature)

  useEffect(() => {
    if (!live) return
    const id = window.setInterval(() => {
      if (!currentFeature()) setLive(null)
    }, CHECK_EVERY_MS)
    return () => window.clearInterval(id)
  }, [live])

  return live
}
