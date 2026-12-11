import React, { useMemo, useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { getMemberStatus } from "../formatters.js";
import MemberDetailsModal from "../components/MemberDetailsModal.jsx";
import MemberRow from "../components/MemberRow.jsx";
import ScreenTitle from "../components/ScreenTitle.jsx";
import { useAppTheme } from "../theme.js";

const filters = [
  { value: "all", label: "All" },
  { value: "active", label: "Active" },
  { value: "expiring", label: "Expiring" },
  { value: "expired", label: "Expired" },
  { value: "suspended", label: "Suspended" },
];

export default function MembersScreen({
  members,
  attendance,
  canManageRoles,
  onAddMember,
  onSuspendMember,
  onRestoreMember,
  onSetPassword,
  onSetRole,
  onDeleteMember,
}) {
  const { colors } = useAppTheme();
  const styles = makeStyles(colors);
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState("all");
  const [selectedMemberId, setSelectedMemberId] = useState(null);
  const selectedMember = members.find((member) => member.id === selectedMemberId) || null;
  const memberVisits = selectedMember
    ? attendance.filter((entry) => entry.memberId === selectedMember.id).sort((a, b) => b.date.localeCompare(a.date))
    : [];
  const filteredMembers = useMemo(() => {
    const term = query.trim().toLowerCase();
    return members.filter((member) => {
      const matchesQuery = !term || [member.name, member.email, member.phone, member.plan].some((value) => value.toLowerCase().includes(term));
      const status = getMemberStatus(member).toLowerCase();
      return matchesQuery && (filter === "all" || status === filter);
    }).sort((a, b) => a.name.localeCompare(b.name));
  }, [filter, members, query]);

  return (
    <View style={styles.screen}>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
        <ScreenTitle eyebrow="GYM COMMUNITY" title="Members" subtitle={`${members.length} members. Tap a member for their profile and check-ins.`} />
        <View style={styles.searchBox}>
          <Text style={styles.searchIcon}>⌕</Text>
          <TextInput value={query} onChangeText={setQuery} placeholder="Search name, email or phone" placeholderTextColor={colors.placeholder} style={styles.searchInput} accessibilityLabel="Search members" />
        </View>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.filters}>
          {filters.map((item) => {
            const selected = filter === item.value;
            return (
              <Pressable key={item.value} onPress={() => setFilter(item.value)} style={[styles.filterChip, selected && styles.selectedChip]} accessibilityRole="button" accessibilityState={{ selected }}>
                <Text style={[styles.filterText, selected && styles.selectedText]}>{item.label}</Text>
              </Pressable>
            );
          })}
        </ScrollView>
        <View style={styles.listHeader}>
          <Text style={styles.listTitle}>Member directory</Text>
          <Text style={styles.count}>{filteredMembers.length} RESULTS</Text>
        </View>
        <View style={styles.list}>
          {filteredMembers.length ? filteredMembers.map((member) => (
            <Pressable key={member.id} onPress={() => setSelectedMemberId(member.id)} accessibilityRole="button" accessibilityLabel={`View ${member.name}'s profile`}>
              <MemberRow member={member} />
            </Pressable>
          )) : <Text style={styles.empty}>No members match your search.</Text>}
        </View>
        <Pressable onPress={onAddMember} style={styles.addButton} accessibilityRole="button">
          <Text style={styles.addText}>＋  Add a member</Text>
        </Pressable>
      </ScrollView>
      <MemberDetailsModal
        member={selectedMember}
        visits={memberVisits}
        onClose={() => setSelectedMemberId(null)}
        onSuspend={onSuspendMember}
        onRestore={onRestoreMember}
        onSetPassword={onSetPassword}
        canManageRoles={canManageRoles}
        onSetRole={onSetRole}
        onDelete={async (memberId) => {
          const archived = await onDeleteMember(memberId);
          if (archived) setSelectedMemberId(null);
          return archived;
        }}
      />
    </View>
  );
}

function makeStyles(colors) {
  return StyleSheet.create({
  screen: { flex: 1 },
  content: { padding: 18, paddingBottom: 26 },
  searchBox: { height: 44, flexDirection: "row", alignItems: "center", gap: 8, paddingHorizontal: 12, borderWidth: 1, borderColor: colors.line, borderRadius: 10, backgroundColor: colors.surface },
  searchIcon: { color: colors.subtle, fontSize: 22 },
  searchInput: { flex: 1, color: colors.ink, fontSize: 12, paddingVertical: 0 },
  filters: { gap: 8, paddingVertical: 15 },
  filterChip: { paddingHorizontal: 13, paddingVertical: 8, borderRadius: 18, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.surface },
  selectedChip: { backgroundColor: colors.darkSurface, borderColor: colors.darkSurface },
  filterText: { color: colors.muted, fontSize: 10, fontWeight: "600" },
  selectedText: { color: "#fff" },
  listHeader: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 5 },
  listTitle: { color: colors.ink, fontSize: 13, fontWeight: "700" },
  count: { color: colors.subtle, fontSize: 9, letterSpacing: 0.6 },
  list: { paddingHorizontal: 12, borderWidth: 1, borderColor: colors.line, borderRadius: 12, backgroundColor: colors.surface },
  empty: { paddingVertical: 26, color: colors.muted, fontSize: 12, textAlign: "center" },
  addButton: { marginTop: 14, minHeight: 44, alignItems: "center", justifyContent: "center", borderRadius: 10, backgroundColor: colors.accent },
  addText: { color: colors.darkSurface, fontSize: 12, fontWeight: "700" },
  });
}
