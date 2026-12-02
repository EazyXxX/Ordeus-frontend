export function TaskTags({ tags }: { tags?: string[] }) {
  if (!tags?.length) return null

  return (
    <span className="mt-1 flex flex-wrap gap-1">
      {tags.map((tag) => (
        <span key={tag} className="max-w-full truncate rounded-md bg-muted px-1.5 py-0.5 text-xs text-muted-foreground" title={`#${tag}`}>
          #{tag}
        </span>
      ))}
    </span>
  )
}
