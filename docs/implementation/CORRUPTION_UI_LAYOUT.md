# Corruption UI with Repairability - Visual Layout

```
┌─────────────────────────────────────────────────────────────────────┐
│  💀 Corruption Options                                              │
├─────────────────────────────────────────────────────────────────────┤
│                                                                     │
│  ⚠️ Warning: This will intentionally damage your PDF files.        │
│     Use only for testing repair tools.                             │
│                                                                     │
├─────────────────────────────────────────────────────────────────────┤
│                                                                     │
│  ┌───────────────────────────────────────────────────────────┐    │
│  │ Corrupt Header  [CRITICAL] [✗ Not Repairable]        [○] │    │
│  │                                                           │    │
│  │ Changes the PDF header signature from %PDF-x.y to an     │    │
│  │ invalid format. Most viewers will reject the file        │    │
│  │ immediately.                                              │    │
│  │                                                           │    │
│  │ 💡 Cannot repair - PDF signature is essential for file   │    │
│  │    recognition                                            │    │
│  └───────────────────────────────────────────────────────────┘    │
│                                                                     │
│  ┌───────────────────────────────────────────────────────────┐    │
│  │ Corrupt EOF  [MAJOR] [✓ Repairable]                 [●] │    │
│  │                                                           │    │
│  │ Corrupts the end-of-file marker (%%EOF). Indicates       │    │
│  │ incomplete or truncated file transfer.                   │    │
│  │                                                           │    │
│  │ 💡 Repairable - EOF marker can be reconstructed          │    │
│  └───────────────────────────────────────────────────────────┘    │
│                                                                     │
│  ┌───────────────────────────────────────────────────────────┐    │
│  │ Corrupt XRef  [MAJOR] [✓ Repairable]                [○] │    │
│  │                                                           │    │
│  │ Damages the cross-reference table that maps object       │    │
│  │ locations. Makes it impossible to locate content.        │    │
│  │                                                           │    │
│  │ 💡 Repairable - XREF table can be rebuilt by scanning    │    │
│  │    objects                                                │    │
│  └───────────────────────────────────────────────────────────┘    │
│                                                                     │
│  ┌───────────────────────────────────────────────────────────┐    │
│  │ Truncate File  [CRITICAL] [✗ Not Repairable]        [○] │    │
│  │                                                           │    │
│  │ Removes the last 20% of the file content, simulating an  │    │
│  │ interrupted download or transfer.                         │    │
│  │                                                           │    │
│  │ 💡 Cannot repair - Lost data cannot be recovered         │    │
│  └───────────────────────────────────────────────────────────┘    │
│                                                                     │
│  ┌───────────────────────────────────────────────────────────┐    │
│  │ Corrupt Objects  [MAJOR] [✓ Repairable]             [●] │    │
│  │                                                           │    │
│  │ Corrupts object definitions throughout the file.         │    │
│  │ Affects every 3rd object marker.                         │    │
│  │                                                           │    │
│  │ 💡 Partially repairable - Depends on which objects are   │    │
│  │    corrupted                                              │    │
│  └───────────────────────────────────────────────────────────┘    │
│                                                                     │
│  ┌───────────────────────────────────────────────────────────┐    │
│  │ Corrupt Streams  [MINOR] [✓ Repairable]             [○] │    │
│  │                                                           │    │
│  │ Damages stream markers that contain compressed content   │    │
│  │ (images, fonts, etc.).                                    │    │
│  │                                                           │    │
│  │ 💡 Repairable - Stream markers can be fixed              │    │
│  └───────────────────────────────────────────────────────────┘    │
│                                                                     │
│  ┌───────────────────────────────────────────────────────────┐    │
│  │ Add Garbage  [MINOR] [✓ Repairable]                 [○] │    │
│  │                                                           │    │
│  │ Inserts random garbage data at multiple points in the    │    │
│  │ file structure.                                           │    │
│  │                                                           │    │
│  │ 💡 Repairable - Garbage data is ignored by parsers       │    │
│  └───────────────────────────────────────────────────────────┘    │
│                                                                     │
│  ┌───────────────────────────────────────────────────────────┐    │
│  │ Remove Trailer  [MAJOR] [✓ Repairable]              [●] │    │
│  │                                                           │    │
│  │ Removes the trailer dictionary that contains critical    │    │
│  │ document metadata and references.                         │    │
│  │                                                           │    │
│  │ 💡 Partially repairable - Trailer can be reconstructed   │    │
│  │    if objects intact                                      │    │
│  └───────────────────────────────────────────────────────────┘    │
│                                                                     │
├─────────────────────────────────────────────────────────────────────┤
│                                                                     │
│              ┌─────────────────────────────────┐                   │
│              │   💀 CORRUPT PDF                │                   │
│              └─────────────────────────────────┘                   │
│                                                                     │
└─────────────────────────────────────────────────────────────────────┘

LEGEND:
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

Severity Badges:
  [CRITICAL]  - Red/Rose background    - Most severe damage
  [MAJOR]     - Orange/Amber background - Significant damage
  [MINOR]     - Blue background         - Minor damage

Repairability Badges:
  [✓ Repairable]     - Green/Emerald background - Can be fixed
  [✗ Not Repairable] - Gray background          - Cannot be fixed

Toggle Switches:
  [●] - Enabled (red/rose color)
  [○] - Disabled (gray color)

Repairability Explanations:
  💡 - Light bulb icon indicates helpful information
  Italic text explains the technical reason for repairability status
```

## Key Features:

### 1. **Three-Badge System**
Each corruption option now displays:
- **Name**: Human-readable corruption type
- **Severity Badge**: Color-coded severity level
- **Repairability Badge**: Whether it can be repaired (with tooltip)

### 2. **Educational Tooltips**
Hover over the repairability badge to see detailed technical explanation

### 3. **Inline Explanations**
Below each description, an italic explanation with 💡 icon explains:
- Why the corruption is repairable or not
- What technical aspect makes it repairable/unrepairable

### 4. **Visual Hierarchy**
```
┌─ Option Name ─────────────────────────────────────┐
│  [Severity] [Repairability]              [Toggle] │
│                                                    │
│  Description of what this corruption does...      │
│                                                    │
│  💡 Technical explanation of repairability        │
└────────────────────────────────────────────────────┘
```

### 5. **Color Coding**
- **Red/Rose**: Danger (enabled toggles, critical severity)
- **Green/Emerald**: Success (repairable)
- **Gray**: Neutral (disabled, not repairable)
- **Orange/Amber**: Warning (major severity)
- **Blue**: Info (minor severity)

## User Benefits:

1. **Informed Decisions**: Users can see which corruptions are repairable before applying them
2. **Learning Tool**: Understand PDF structure by seeing what can/cannot be fixed
3. **Testing Strategy**: Choose appropriate corruptions for testing repair tools
4. **Transparency**: Clear explanation of why something is or isn't repairable
