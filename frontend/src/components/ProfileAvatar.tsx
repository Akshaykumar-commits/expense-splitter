export function ProfileAvatar({ name, photo, className }: { name: string; photo?: string | null | undefined; className: string }) {
  const initials = name.trim().split(/\s+/).slice(0, 2).map((part) => part.charAt(0).toUpperCase()).join("") || "ES";
  return <span className={`${className} profile-avatar`} aria-hidden="true">
    {photo ? <img src={photo} alt="" /> : initials}
  </span>;
}
