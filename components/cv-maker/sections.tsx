"use client";

import { useId } from "react";
import { ChevronDownIcon, PlusIcon } from "lucide-react";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { surface } from "@/components/ui/surface";
import { confirmAction } from "@/lib/confirm";
import {
  SECTION_TYPES,
  TEMPLATES,
  emptyExperience,
  emptySection,
  newId,
  sectionHeading,
  type CvData,
  type CvSection,
  type SectionType,
  type TemplateId,
} from "@/lib/cv-maker/model";
import { cn } from "@/lib/utils";
import { Hints, IssueCount, ListField, RowMenu, TextArea, TextField, fieldId, move, useFolded } from "./fields";

export type Change = (edit: (draft: CvData) => void) => void;

// Everything editable sits on a card like this, on the site's surface: one per section, or one per entry where a section holds several.
const panel = cn(surface, "p-4 sm:p-5");

function Panel({ children }: { children: React.ReactNode }) {
  return <div className={cn(panel, "grid grid-cols-1 gap-3")}>{children}</div>;
}

const Chevron = ({ folded }: { folded: boolean }) => (
  <ChevronDownIcon aria-hidden className={cn("size-4 shrink-0 text-muted-foreground transition-transform duration-200", folded && "-rotate-90")} />
);

const foldButton =
  "flex min-w-0 items-center gap-1.5 rounded-lg text-left outline-none transition-colors duration-150 focus-visible:ring-3 focus-visible:ring-ring/50";

/**
 * A section of the editor. Every section has the same head: an arrow that
 * folds it away, its heading, how much it holds, the problems inside while
 * it's folded, and its menu. The head sits over a rule, like the PDF's own
 * headings, and stays pinned under the site header while the section scrolls
 * by, so it always says where you are.
 */
function Section({
  foldKey,
  heading,
  editableHeading,
  count,
  issues,
  actions,
  children,
  id,
}: {
  foldKey: string;
  heading: string;
  /** An "Other" section's own heading, typed in place of the fixed one. */
  editableHeading?: React.ReactNode;
  count?: string;
  /** Where this section's problems are filed, to count them while it's folded. */
  issues: string[];
  actions?: React.ReactNode;
  children: React.ReactNode;
  id?: string;
}) {
  const [folded, toggle] = useFolded(foldKey);
  const contentId = useId();
  return (
    <section id={id} className="grid grid-cols-1 gap-4">
      <div className="sticky top-[calc(3.5rem+1px+env(safe-area-inset-top))] z-10 -mt-2 flex items-center gap-2 border-b bg-background pt-2 pb-1.5 md:top-[calc(4rem+1px+env(safe-area-inset-top))]">
        {editableHeading ? (
          <>
            <button
              type="button"
              onClick={toggle}
              aria-expanded={!folded}
              aria-controls={contentId}
              aria-label={`${folded ? "Show" : "Hide"} ${heading || "this section"}`}
              className={cn(foldButton, "-ml-2 size-10 shrink-0 justify-center hover:bg-muted/60")}
            >
              <Chevron folded={folded} />
            </button>
            <div className="-ml-2 min-w-0 flex-1">{editableHeading}</div>
          </>
        ) : (
          <h2 className="min-w-0 flex-1">
            <button
              type="button"
              onClick={toggle}
              aria-expanded={!folded}
              aria-controls={contentId}
              className={cn(foldButton, "-ml-2 h-10 w-full px-2 hover:bg-muted/60")}
            >
              <Chevron folded={folded} />
              <span className="truncate text-lg font-bold tracking-tight">{heading}</span>
            </button>
          </h2>
        )}
        <div className="flex shrink-0 items-center gap-2">
          {folded && <IssueCount targets={issues} />}
          {count && <span className="text-sm text-muted-foreground tabular-nums">{count}</span>}
          {actions}
        </div>
      </div>
      <div id={contentId} className={cn("grid grid-cols-1 gap-3", folded && "hidden")}>
        {children}
      </div>
    </section>
  );
}

/**
 * One entry in a section (a role, a degree, a project) on its own panel,
 * numbered, with its menu in the corner. Folded, it shows one line saying
 * what it is.
 */
function Entry({
  id,
  name,
  summary,
  issues,
  menu,
  children,
}: {
  id: string;
  name: string;
  summary: string;
  issues: string[];
  menu: React.ReactNode;
  children: React.ReactNode;
}) {
  const [folded, toggle] = useFolded(`entry:${id}`);
  const contentId = useId();
  return (
    <div className={cn(panel, "grid grid-cols-1 gap-3")} id={fieldId(`item:${id}`)}>
      <div className="-my-1.5 -mr-1.5 flex items-center gap-2 sm:-mr-2.5">
        <h3 className="min-w-0 flex-1">
          <button
            type="button"
            onClick={toggle}
            aria-expanded={!folded}
            aria-controls={contentId}
            className={cn(foldButton, "-ml-2 h-9 w-full px-2 hover:bg-muted/60 dark:hover:bg-white/[0.05]")}
          >
            <Chevron folded={folded} />
            <span className="shrink-0 text-sm font-semibold">{name}</span>
            {folded && summary && <span className="truncate text-sm text-muted-foreground">{summary}</span>}
          </button>
        </h3>
        {folded && <IssueCount targets={issues} />}
        {menu}
      </div>
      <div id={contentId} className={cn("grid grid-cols-1 gap-3", folded && "hidden")}>
        {children}
        <Hints target={`item:${id}`} className="mt-0" />
      </div>
    </div>
  );
}

const addButton =
  "inline-flex h-9 items-center gap-1.5 justify-self-start rounded-full px-3 -ml-3 text-sm font-medium text-muted-foreground transition-colors duration-150 outline-none hover:bg-muted hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50 pointer-coarse:h-11";

function AddButton({ label, onClick }: { label: string; onClick: () => void }) {
  return (
    <button type="button" className={addButton} onClick={onClick}>
      <PlusIcon className="size-4" aria-hidden />
      {label}
    </button>
  );
}

export function BasicsEditor({ cv, change }: { cv: CvData; change: Change }) {
  const { basics } = cv;
  const set = (key: Exclude<keyof CvData["basics"], "links">) => (value: string) => change((draft) => void (draft.basics[key] = value));
  return (
    <>
      <Section foldKey="contact" heading="Contact" issues={["name", "headline", "email", "phone", "location", "links"].map((key) => `basics.${key}`)}>
        <Panel>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <TextField label="Name" value={basics.name} onChange={set("name")} target="basics.name" autoComplete="name" />
            <TextField label="Headline" value={basics.headline} onChange={set("headline")} target="basics.headline" />
            <TextField label="Email" type="email" value={basics.email} onChange={set("email")} target="basics.email" autoComplete="email" />
            <TextField label="Phone" type="tel" value={basics.phone} onChange={set("phone")} target="basics.phone" autoComplete="tel" />
            <TextField label="Location" value={basics.location} onChange={set("location")} target="basics.location" className="sm:col-span-2" />
            <div className="sm:col-span-2" id={fieldId("basics.links")}>
              <ListField
                label="Links"
                items={basics.links}
                text={(link) => link.url}
                make={(url, id) => ({ id, label: "", url })}
                onChange={(links) => change((draft) => void (draft.basics.links = links))}
                max={6}
              />
              <Hints target="basics.links" />
            </div>
          </div>
        </Panel>
      </Section>
      <Section foldKey="summary" heading="Summary" issues={["basics.summary"]}>
        <Panel>
          <TextArea label="Summary" hideLabel value={basics.summary} onChange={set("summary")} target="basics.summary" rows={3} />
        </Panel>
      </Section>
    </>
  );
}

export function RemoteEditor({ cv, change }: { cv: CvData; change: Change }) {
  const set = (key: keyof CvData["remote"]) => (value: string) => change((draft) => void (draft.remote[key] = value));
  return (
    <Section foldKey="remote" heading="Remote work" issues={["timezone", "hours", "authorization", "experience"].map((key) => `remote.${key}`)}>
      <Panel>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <TextField label="Time zone" value={cv.remote.timezone} onChange={set("timezone")} target="remote.timezone" />
          <TextField label="Working hours" value={cv.remote.hours} onChange={set("hours")} target="remote.hours" />
          <TextField label="Where you can work" value={cv.remote.authorization} onChange={set("authorization")} target="remote.authorization" className="sm:col-span-2" />
          <TextArea label="Remote experience" value={cv.remote.experience} onChange={set("experience")} target="remote.experience" className="sm:col-span-2" />
        </div>
      </Panel>
    </Section>
  );
}

type Bullet = { id: string; text: string };

function BulletsField({ bullets, onChange, label = "Bullet points" }: { bullets: Bullet[]; onChange: (bullets: Bullet[]) => void; label?: string }) {
  return (
    <ListField
      label={label}
      items={bullets}
      text={(bullet) => bullet.text}
      make={(text, id) => ({ id, text })}
      onChange={onChange}
      max={20}
      hintTarget={(bullet) => `bullet:${bullet.id}`}
      bold
    />
  );
}

function Dates({
  item,
  onChange,
}: {
  item: { start: string; end: string; current: boolean };
  onChange: (key: "start" | "end" | "current", value: string | boolean) => void;
}) {
  return (
    <div className="grid grid-cols-2 gap-3">
      <TextField label="Start" value={item.start} onChange={(value) => onChange("start", value)} />
      <div>
        <TextField label="End" value={item.current ? "" : item.end} onChange={(value) => onChange("end", value)} />
        <label className="mt-1.5 flex items-center gap-2 text-xs text-muted-foreground">
          <input type="checkbox" checked={item.current} onChange={(event) => onChange("current", event.target.checked)} className="size-3.5 accent-primary" />
          Current
        </label>
      </div>
    </div>
  );
}

// What a section's entries are called: in its count ("2 roles") and on each entry ("Role 1").
const NOUN: Record<SectionType, [string, string]> = {
  experience: ["role", "roles"],
  education: ["entry", "entries"],
  projects: ["project", "projects"],
  skills: ["skill", "skills"],
  certifications: ["certification", "certifications"],
  awards: ["award", "awards"],
  languages: ["language", "languages"],
  volunteering: ["entry", "entries"],
  custom: ["item", "items"],
};

const splitSkills = (skills: string) => skills.split(/[,;]/).filter((skill) => skill.trim());

const written = (bullets: { text: string }[]) => bullets.some((bullet) => bullet.text.trim());

/** How much the section holds, counting only what has something written in it. */
function countOf(section: CvSection): string | undefined {
  const n =
    section.type === "skills"
      ? section.groups.reduce((sum, group) => sum + splitSkills(group.skills).length, 0)
      : section.type === "experience"
        ? section.items.filter((item) => item.role.trim() || item.organisation.trim() || written(item.bullets)).length
        : section.type === "education"
          ? section.items.filter((item) => item.degree.trim() || item.organisation.trim() || written(item.bullets)).length
          : section.type === "projects"
            ? section.items.filter((item) => item.name.trim() || item.tech.trim() || written(item.bullets)).length
            : section.items.filter((item) => item.text.trim()).length;
  return n > 0 ? `${n} ${NOUN[section.type][n === 1 ? 0 : 1]}` : undefined;
}

const entryName = (type: SectionType, index: number) => `${NOUN[type][0][0].toUpperCase()}${NOUN[type][0].slice(1)} ${index + 1}`;

const dates = (item: { start: string; end: string; current: boolean }) => [item.start.trim(), item.current ? "Present" : item.end.trim()].filter(Boolean).join(" – ");

/** Everywhere a section's problems are filed: the section itself, its entries and their bullets. */
function issuesOf(section: CvSection): string[] {
  const targets = [`section:${section.id}`];
  if (section.type === "skills") targets.push(...section.groups.map((group) => `item:${group.id}`));
  else if (section.type === "experience" || section.type === "education" || section.type === "projects") {
    for (const item of section.items) targets.push(`item:${item.id}`, ...item.bullets.map((bullet) => `bullet:${bullet.id}`));
  } else targets.push(...section.items.map((item) => `item:${item.id}`));
  return targets;
}

/** One section of the CV, whatever its kind, in the one standard format. */
export function SectionEditor({ section, index, count, change }: { section: CvSection; index: number; count: number; change: Change }) {
  const headingId = useId();
  const edit = (fn: (draft: CvSection) => void) =>
    change((draft) => {
      const target = draft.sections.find((candidate) => candidate.id === section.id);
      if (target) fn(target);
    });
  const name = sectionHeading(section).trim() || SECTION_TYPES[section.type].label;
  const remove = async () => {
    const ok = await confirmAction({
      title: `Remove ${name}?`,
      description: "Everything in this section goes with it.",
      confirmLabel: "Remove",
      destructive: true,
    });
    if (ok) change((draft) => void draft.sections.splice(index, 1));
  };
  const entryMenu = (itemIndex: number, length: number, label: string, onMove: (by: -1 | 1) => void, onRemove: () => void) => (
    <RowMenu label={label} onUp={itemIndex > 0 ? () => onMove(-1) : undefined} onDown={itemIndex < length - 1 ? () => onMove(1) : undefined} onRemove={onRemove} />
  );

  let body: React.ReactNode = null;
  if (section.type === "experience" || section.type === "education") {
    const isJob = section.type === "experience";
    body = (
      <>
        {section.items.map((item, itemIndex) => {
          const title = "role" in item ? item.role : item.degree;
          const set = (key: string, value: string | boolean) =>
            edit((draft) => {
              if (draft.type === "experience" || draft.type === "education") (draft.items[itemIndex] as Record<string, unknown>)[key] = value;
            });
          return (
            <Entry
              key={item.id}
              id={item.id}
              name={entryName(section.type, itemIndex)}
              summary={[title.trim(), item.organisation.trim(), dates(item)].filter(Boolean).join(" · ")}
              issues={[`item:${item.id}`, ...item.bullets.map((bullet) => `bullet:${bullet.id}`)]}
              menu={entryMenu(
                itemIndex,
                section.items.length,
                [title, item.organisation].filter(Boolean).join(", ") || (isJob ? "this role" : "this entry"),
                (by) => edit((draft) => void ((draft.type === "experience" || draft.type === "education") && move(draft.items as unknown[], itemIndex, by))),
                () => edit((draft) => void ((draft.type === "experience" || draft.type === "education") && draft.items.splice(itemIndex, 1))),
              )}
            >
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <TextField label={isJob ? "Job title" : "Degree"} value={title} onChange={(value) => set(isJob ? "role" : "degree", value)} />
                <TextField label={isJob ? "Company" : "School"} value={item.organisation} onChange={(value) => set("organisation", value)} />
                <TextField label="Location" value={item.location} onChange={(value) => set("location", value)} />
                <Dates item={item} onChange={set} />
              </div>
              <BulletsField
                label={isJob ? "Bullet points" : "Details"}
                bullets={item.bullets}
                onChange={(bullets) =>
                  edit((draft) => {
                    if (draft.type === "experience" || draft.type === "education") draft.items[itemIndex].bullets = bullets;
                  })
                }
              />
            </Entry>
          );
        })}
        <AddButton
          label={isJob ? "Add role" : "Add entry"}
          onClick={() =>
            edit((draft) => {
              if (draft.type === "experience") draft.items.push(emptyExperience());
              if (draft.type === "education") draft.items.push({ id: newId(), degree: "", organisation: "", location: "", start: "", end: "", current: false, bullets: [] });
            })
          }
        />
      </>
    );
  } else if (section.type === "projects") {
    body = (
      <>
        {section.items.map((item, itemIndex) => (
          <Entry
            key={item.id}
            id={item.id}
            name={entryName(section.type, itemIndex)}
            summary={item.name.trim()}
            issues={[`item:${item.id}`, ...item.bullets.map((bullet) => `bullet:${bullet.id}`)]}
            menu={entryMenu(
              itemIndex,
              section.items.length,
              item.name || "this project",
              (by) => edit((draft) => void (draft.type === "projects" && move(draft.items, itemIndex, by))),
              () => edit((draft) => void (draft.type === "projects" && draft.items.splice(itemIndex, 1))),
            )}
          >
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <TextField label="Name" value={item.name} onChange={(value) => edit((draft) => void (draft.type === "projects" && (draft.items[itemIndex].name = value)))} />
              <TextField label="Link" value={item.link} onChange={(value) => edit((draft) => void (draft.type === "projects" && (draft.items[itemIndex].link = value)))} />
              <TextField
                label="Built with"
                value={item.tech}
                onChange={(value) => edit((draft) => void (draft.type === "projects" && (draft.items[itemIndex].tech = value)))}
                className="sm:col-span-2"
              />
            </div>
            <BulletsField bullets={item.bullets} onChange={(bullets) => edit((draft) => void (draft.type === "projects" && (draft.items[itemIndex].bullets = bullets)))} />
          </Entry>
        ))}
        <AddButton label="Add project" onClick={() => edit((draft) => void (draft.type === "projects" && draft.items.push({ id: newId(), name: "", link: "", tech: "", bullets: [] })))} />
      </>
    );
  } else if (section.type === "skills") {
    body = (
      <>
        <Panel>
          {section.groups.map((group, groupIndex) => (
            <div key={group.id} id={fieldId(`item:${group.id}`)}>
              <div className="flex items-end gap-2">
                <div className="grid min-w-0 flex-1 grid-cols-[minmax(0,10rem)_minmax(0,1fr)] gap-2">
                  {/* Labels show once, over the first row. */}
                  <TextField
                    label="Group"
                    hideLabel={groupIndex > 0}
                    value={group.label}
                    onChange={(value) => edit((draft) => void (draft.type === "skills" && (draft.groups[groupIndex].label = value)))}
                  />
                  <TextField
                    label="Skills"
                    hideLabel={groupIndex > 0}
                    value={group.skills}
                    onChange={(value) => edit((draft) => void (draft.type === "skills" && (draft.groups[groupIndex].skills = value)))}
                  />
                </div>
                <div className="-mr-1.5 pb-0.5 sm:-mr-2.5 pointer-coarse:pb-0">
                  {entryMenu(
                    groupIndex,
                    section.groups.length,
                    group.label || `skills row ${groupIndex + 1}`,
                    (by) => edit((draft) => void (draft.type === "skills" && move(draft.groups, groupIndex, by))),
                    () => edit((draft) => void (draft.type === "skills" && draft.groups.splice(groupIndex, 1))),
                  )}
                </div>
              </div>
              <Hints target={`item:${group.id}`} />
            </div>
          ))}
        </Panel>
        <AddButton label="Add row" onClick={() => edit((draft) => void (draft.type === "skills" && draft.groups.push({ id: newId(), label: "", skills: "" })))} />
      </>
    );
  } else {
    body = (
      <Panel>
        <ListField
          label={name}
          hideLabel
          items={section.items}
          text={(item) => item.text}
          make={(text, id) => ({ id, text })}
          onChange={(items) =>
            edit((draft) => {
              if (draft.type !== "experience" && draft.type !== "education" && draft.type !== "projects" && draft.type !== "skills") draft.items = items;
            })
          }
          max={30}
          hintTarget={(item) => `item:${item.id}`}
          bold
        />
      </Panel>
    );
  }

  return (
    <Section
      id={fieldId(`section:${section.id}`)}
      foldKey={`section:${section.id}`}
      heading={name}
      count={countOf(section)}
      issues={issuesOf(section)}
      editableHeading={
        section.type === "custom" ? (
          <>
            <label htmlFor={headingId} className="sr-only">
              Heading of this section
            </label>
            <input
              id={headingId}
              value={section.title}
              onChange={(event) => edit((draft) => void (draft.title = event.target.value))}
              className="h-10 w-full min-w-0 rounded-lg bg-transparent px-2 text-lg font-bold tracking-tight outline-none transition-colors duration-150 hover:bg-muted/60 focus-visible:bg-muted/60 focus-visible:ring-3 focus-visible:ring-ring/50"
            />
          </>
        ) : undefined
      }
      actions={
        <RowMenu
          label={`the ${name} section`}
          onUp={index > 0 ? () => change((draft) => move(draft.sections, index, -1)) : undefined}
          onDown={index < count - 1 ? () => change((draft) => move(draft.sections, index, 1)) : undefined}
          onRemove={remove}
        />
      }
    >
      <Hints target={`section:${section.id}`} className="mt-0" />
      {body}
    </Section>
  );
}

/** Adds a section the CV doesn't have yet. Each standard section appears once; "Other" sections, each with its own heading, can repeat. */
export function AddSection({ cv, change }: { cv: CvData; change: Change }) {
  const present = new Set(cv.sections.map((section) => section.type));
  const available = (Object.keys(SECTION_TYPES) as SectionType[]).filter((type) => type === "custom" || !present.has(type));
  return (
    <DropdownMenu>
      <DropdownMenuTrigger className={cn(addButton, "data-[state=open]:bg-muted")}>
        <PlusIcon className="size-4" aria-hidden />
        Add section
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" className="w-60 rounded-xl p-1.5">
        {available.map((type) => (
          <DropdownMenuItem key={type} className="rounded-lg px-2 py-1.5" onSelect={() => change((draft) => void draft.sections.push(emptySection(type)))}>
            {type === "custom" ? "Other, with your own heading" : SECTION_TYPES[type].label}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

/** A row of choices, one picked: the font, the paper, the text size. */
function Segmented<T extends string>({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: T;
  options: { value: T; label: string; className?: string }[];
  onChange: (value: T) => void;
}) {
  const name = useId();
  return (
    <fieldset className="flex rounded-full border p-0.5">
      <legend className="sr-only">{label}</legend>
      {options.map((option) => (
        <label
          key={option.value}
          className={cn(
            "relative flex h-7 cursor-pointer items-center rounded-full px-3 text-xs font-medium transition-colors duration-150 has-[:focus-visible]:ring-3 has-[:focus-visible]:ring-ring/50 pointer-coarse:h-10",
            value === option.value ? "bg-secondary text-secondary-foreground" : "text-muted-foreground hover:text-foreground",
            option.className,
          )}
        >
          <input type="radio" name={name} value={option.value} className="sr-only" checked={value === option.value} onChange={() => onChange(option.value)} />
          {option.label}
        </label>
      ))}
    </fieldset>
  );
}

/** How the PDF looks, set beside the PDF itself. */
export function DesignControls({ cv, change }: { cv: CvData; change: Change }) {
  const { design } = cv;
  return (
    <div className="flex flex-wrap items-center gap-2">
      <Segmented<TemplateId>
        label="Font"
        value={design.template}
        // Each choice is set in its own kind of face, so the toggle shows what it does.
        options={(Object.keys(TEMPLATES) as TemplateId[]).map((id) => ({
          value: id,
          label: TEMPLATES[id].label,
          className: id === "classic" ? "font-serif text-[0.8125rem]" : undefined,
        }))}
        onChange={(value) => change((draft) => void (draft.design.template = value))}
      />
      <Segmented
        label="Paper"
        value={design.paper}
        options={[
          { value: "a4", label: "A4" },
          { value: "letter", label: "Letter" },
        ]}
        onChange={(value) => change((draft) => void (draft.design.paper = value))}
      />
      <Segmented
        label="Text size"
        value={design.fontSize}
        options={[
          { value: "10", label: "Small" },
          { value: "10.5", label: "Medium" },
          { value: "11", label: "Large" },
        ]}
        onChange={(value) => change((draft) => void (draft.design.fontSize = value))}
      />
    </div>
  );
}
