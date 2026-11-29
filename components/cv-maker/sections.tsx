"use client";

import { useId } from "react";
import { PlusIcon } from "lucide-react";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { confirmAction } from "@/lib/confirm";
import {
  SECTION_TYPES,
  TEMPLATES,
  emptyExperience,
  emptySection,
  newId,
  type CvData,
  type CvSection,
  type SectionType,
  type TemplateId,
} from "@/lib/cv-maker/model";
import { cn } from "@/lib/utils";
import { Hints, ListField, RowMenu, TextArea, TextField, fieldId, move } from "./fields";

export type Change = (edit: (draft: CvData) => void) => void;

/**
 * A part of the editor: a heading over a rule, like the PDF's own section
 * headings, and what's under it. The heading stays pinned under the site
 * header while its part scrolls by, so it always says where you are, and it
 * counts what the part holds.
 */
function Group({
  heading,
  count,
  actions,
  children,
  id,
}: {
  heading: React.ReactNode;
  count?: string;
  actions?: React.ReactNode;
  children: React.ReactNode;
  id?: string;
}) {
  return (
    <section id={id} className="grid gap-4">
      <div className="sticky top-[calc(3.5rem+1px+env(safe-area-inset-top))] z-10 -mt-2 flex items-center justify-between gap-3 border-b bg-background pt-2 pb-1.5 md:top-[calc(4rem+1px+env(safe-area-inset-top))]">
        {typeof heading === "string" ? <h2 className="py-1 text-lg font-bold tracking-tight">{heading}</h2> : heading}
        <div className="flex shrink-0 items-center gap-1">
          {count && <span className="text-sm text-muted-foreground tabular-nums">{count}</span>}
          {actions}
        </div>
      </div>
      {children}
    </section>
  );
}

// What a section's entries are called: in its count ("2 roles") and over each entry ("Role 1").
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

function countOf(section: CvSection): string | undefined {
  const n =
    section.type === "skills"
      ? section.groups.reduce((sum, group) => sum + group.skills.split(/[,;]/).filter((skill) => skill.trim()).length, 0)
      : section.type === "experience" || section.type === "education" || section.type === "projects"
        ? section.items.length
        : section.items.filter((item) => item.text.trim()).length;
  return n > 0 ? `${n} ${NOUN[section.type][n === 1 ? 0 : 1]}` : undefined;
}

const entryName = (type: SectionType, index: number) => `${NOUN[type][0][0].toUpperCase()}${NOUN[type][0].slice(1)} ${index + 1}`;

const addButton =
  "inline-flex h-9 items-center gap-1.5 justify-self-start rounded-full px-3 -ml-3 text-sm font-medium text-muted-foreground transition-colors duration-150 outline-none hover:bg-muted hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50 pointer-coarse:h-11";

export function BasicsEditor({ cv, change }: { cv: CvData; change: Change }) {
  const { basics } = cv;
  const set = (key: Exclude<keyof CvData["basics"], "links">) => (value: string) => change((draft) => void (draft.basics[key] = value));
  return (
    <>
      <Group heading="Contact">
        <div className="grid gap-3 sm:grid-cols-2">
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
              marker={false}
            />
            <Hints target="basics.links" />
          </div>
        </div>
      </Group>
      <Group heading="Summary">
        <TextArea label="Summary" hideLabel value={basics.summary} onChange={set("summary")} target="basics.summary" rows={3} />
      </Group>
    </>
  );
}

export function RemoteEditor({ cv, change }: { cv: CvData; change: Change }) {
  const set = (key: keyof CvData["remote"]) => (value: string) => change((draft) => void (draft.remote[key] = value));
  return (
    <Group heading="Remote work">
      <div className="grid gap-3 sm:grid-cols-2">
        <TextField label="Time zone" value={cv.remote.timezone} onChange={set("timezone")} target="remote.timezone" />
        <TextField label="Working hours" value={cv.remote.hours} onChange={set("hours")} target="remote.hours" />
        <TextField label="Where you can work" value={cv.remote.authorization} onChange={set("authorization")} target="remote.authorization" className="sm:col-span-2" />
        <TextArea label="Remote experience" value={cv.remote.experience} onChange={set("experience")} target="remote.experience" className="sm:col-span-2" />
      </div>
    </Group>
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
    />
  );
}

/** One entry in a section, on its own panel, numbered, with its menu in its top corner, so where one ends and the next begins is plain. */
function Entry({ id, name, menu, children }: { id: string; name: string; menu: React.ReactNode; children: React.ReactNode }) {
  return (
    <div className="grid gap-3 rounded-2xl bg-muted/70 p-4 ring-1 ring-black/[0.04] sm:p-5 dark:bg-white/[0.04] dark:ring-white/[0.07]" id={fieldId(`item:${id}`)}>
      <div className="-my-1 -mr-1.5 flex items-center justify-between gap-2 sm:-mr-2.5">
        <h3 className="text-sm font-semibold">{name}</h3>
        {menu}
      </div>
      {children}
      <Hints target={`item:${id}`} className="mt-0" />
    </div>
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

/** One section of the CV, whatever its type, with its heading editable in place. */
export function SectionEditor({ section, index, count, change }: { section: CvSection; index: number; count: number; change: Change }) {
  const headingId = useId();
  const edit = (fn: (draft: CvSection) => void) =>
    change((draft) => {
      const target = draft.sections.find((candidate) => candidate.id === section.id);
      if (target) fn(target);
    });
  const remove = async () => {
    const ok = await confirmAction({
      title: `Remove ${section.title.trim() || SECTION_TYPES[section.type].label}?`,
      description: "Everything in this section goes with it.",
      confirmLabel: "Remove",
      destructive: true,
    });
    if (ok) change((draft) => void draft.sections.splice(index, 1));
  };
  const name = section.title.trim() || SECTION_TYPES[section.type].label;
  const entryMenu = (itemIndex: number, length: number, label: string, onMove: (by: -1 | 1) => void, onRemove: () => void) => (
    <RowMenu label={label} onUp={itemIndex > 0 ? () => onMove(-1) : undefined} onDown={itemIndex < length - 1 ? () => onMove(1) : undefined} onRemove={onRemove} />
  );

  let body: React.ReactNode = null;
  if (section.type === "experience" || section.type === "education") {
    const isJob = section.type === "experience";
    body = (
      <>
        <div className="grid gap-3">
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
                menu={entryMenu(
                  itemIndex,
                  section.items.length,
                  [title, item.organisation].filter(Boolean).join(", ") || (isJob ? "this role" : "this entry"),
                  (by) => edit((draft) => void ((draft.type === "experience" || draft.type === "education") && move(draft.items as unknown[], itemIndex, by))),
                  () => edit((draft) => void ((draft.type === "experience" || draft.type === "education") && draft.items.splice(itemIndex, 1))),
                )}
              >
                <div className="grid gap-3 sm:grid-cols-2">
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
        </div>
        <button
          type="button"
          className={addButton}
          onClick={() =>
            edit((draft) => {
              if (draft.type === "experience") draft.items.push(emptyExperience());
              if (draft.type === "education") draft.items.push({ id: newId(), degree: "", organisation: "", location: "", start: "", end: "", current: false, bullets: [] });
            })
          }
        >
          <PlusIcon className="size-4" aria-hidden />
          {isJob ? "Add role" : "Add entry"}
        </button>
      </>
    );
  } else if (section.type === "projects") {
    body = (
      <>
        <div className="grid gap-3">
          {section.items.map((item, itemIndex) => (
            <Entry
              key={item.id}
              id={item.id}
              name={entryName(section.type, itemIndex)}
              menu={entryMenu(
                itemIndex,
                section.items.length,
                item.name || "this project",
                (by) => edit((draft) => void (draft.type === "projects" && move(draft.items, itemIndex, by))),
                () => edit((draft) => void (draft.type === "projects" && draft.items.splice(itemIndex, 1))),
              )}
            >
              <div className="grid gap-3 sm:grid-cols-2">
                <TextField label="Name" value={item.name} onChange={(value) => edit((draft) => void (draft.type === "projects" && (draft.items[itemIndex].name = value)))} />
                <TextField label="Link" value={item.link} onChange={(value) => edit((draft) => void (draft.type === "projects" && (draft.items[itemIndex].link = value)))} />
              </div>
              <BulletsField bullets={item.bullets} onChange={(bullets) => edit((draft) => void (draft.type === "projects" && (draft.items[itemIndex].bullets = bullets)))} />
            </Entry>
          ))}
        </div>
        <button
          type="button"
          className={addButton}
          onClick={() => edit((draft) => void (draft.type === "projects" && draft.items.push({ id: newId(), name: "", link: "", bullets: [] })))}
        >
          <PlusIcon className="size-4" aria-hidden />
          Add project
        </button>
      </>
    );
  } else if (section.type === "skills") {
    body = (
      <>
        <div className="grid gap-2">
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
                <div className="pb-0.5 pointer-coarse:pb-0">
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
        </div>
        <button
          type="button"
          className={addButton}
          onClick={() => edit((draft) => void (draft.type === "skills" && draft.groups.push({ id: newId(), label: "", skills: "" })))}
        >
          <PlusIcon className="size-4" aria-hidden />
          Add row
        </button>
      </>
    );
  } else {
    body = (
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
      />
    );
  }

  return (
    <Group
      id={fieldId(`section:${section.id}`)}
      count={countOf(section)}
      heading={
        <div className="min-w-0 flex-1">
          <label htmlFor={headingId} className="sr-only">
            Heading of the {SECTION_TYPES[section.type].label} section
          </label>
          <input
            id={headingId}
            value={section.title}
            onChange={(event) => edit((draft) => void (draft.title = event.target.value))}
            className="-ml-2 h-9 w-full min-w-0 rounded-lg bg-transparent px-2 text-lg font-bold tracking-tight outline-none transition-colors duration-150 hover:bg-muted/60 focus-visible:bg-muted/60 focus-visible:ring-3 focus-visible:ring-ring/50"
          />
          <Hints target={`section:${section.id}`} className="mt-0.5" />
        </div>
      }
      actions={
        <RowMenu
          label={`the ${name} section`}
          onUp={index > 0 ? () => change((draft) => move(draft.sections, index, -1)) : undefined}
          onDown={index < count - 1 ? () => change((draft) => move(draft.sections, index, 1)) : undefined}
          onRemove={remove}
          className="self-start"
        />
      }
    >
      {body}
    </Group>
  );
}

export function AddSection({ change }: { change: Change }) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger className={cn(addButton, "data-[state=open]:bg-muted")}>
        <PlusIcon className="size-4" aria-hidden />
        Add section
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" className="w-52 rounded-xl p-1.5">
        {(Object.keys(SECTION_TYPES) as SectionType[]).map((type) => (
          <DropdownMenuItem key={type} className="rounded-lg px-2 py-1.5" onSelect={() => change((draft) => void draft.sections.push(emptySection(type)))}>
            {SECTION_TYPES[type].label}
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
