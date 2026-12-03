import SideDrawer from '../common/SideDrawer.jsx';

const rules = [
  ['Be Respectful', 'Treat every member with kindness—no hate speech, harassment, bullying, or personal attacks.'],
  ['No Spam or Flooding', 'Avoid repeating messages, excessive caps, emoji walls, or promotional links.'],
  ['Keep Content Safe (SFW)', 'Do not share explicit, violent, illegal, or NSFW text, images, or links.'],
  ['Protect Privacy', 'Never share personal information (phone numbers, addresses, private chats, or photos) without consent.'],
  ['No Impersonation', 'Do not pretend to be staff, moderators, or other community members.'],
  ['Stay On-Topic in Rooms', "Respect each room's theme and description when chatting."],
  ['Use Appropriate Language', 'Keep conversations civil and avoid abusive or toxic slurs.'],
  ['No Alt-Account Abuse', 'Do not use multiple accounts to bypass bans, mutes, or room limits.'],
  ['Respect Staff Decisions', 'Follow instructions from moderators and admins; report issues calmly instead of arguing in public chat.'],
  ['Keep Linkenger Friendly', 'Help new members feel welcome and report rule-breakers using proper channels.'],
];

export default function RulesDrawer({ open, onClose }) {
  return <SideDrawer open={open} title="Rules" onClose={onClose}><div className="flex-1 space-y-2 overflow-y-auto p-3">{rules.map(([title, body], index) => <article key={title} className="rounded-lg bg-[#222222] p-3"><h3 className="text-sm font-bold text-white">{index + 1}. {title}</h3><p className="mt-1 text-sm leading-5 text-[#b8b8b8]">{body}</p></article>)}</div></SideDrawer>;
}
