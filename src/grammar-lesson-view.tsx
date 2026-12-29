import { Fragment } from 'react';
import { Image, StyleSheet, Text, View, type ImageSourcePropType } from 'react-native';
import { colors } from './ui';

type InlineProps = { text: string };

function InlineText({ text }: InlineProps) {
  const parts = text.split(/(\*\*[^*]+\*\*|__[^_]+__|`[^`]+`|\*[^*]+\*|_[^_]+_)/g);
  return <>{parts.map((part, index) => {
    if (part.startsWith('**') || part.startsWith('__')) {
      return <Text key={index} style={local.bold}>{part.slice(2, -2)}</Text>;
    }
    if (part.startsWith('`')) return <Text key={index} style={local.code}>{part.slice(1, -1)}</Text>;
    if ((part.startsWith('*') && part.endsWith('*')) || (part.startsWith('_') && part.endsWith('_'))) {
      return <Text key={index} style={local.italic}>{part.slice(1, -1)}</Text>;
    }
    return <Fragment key={index}>{part}</Fragment>;
  })}</>;
}

export function GrammarLessonView({ markdown, images }: {
  markdown: string;
  images: Record<string, ImageSourcePropType>;
}) {
  const lines = markdown.replace(/\r\n/g, '\n').split('\n');
  const blocks: React.ReactNode[] = [];
  let paragraph: string[] = [];
  let code: string[] | null = null;

  function flushParagraph() {
    if (!paragraph.length) return;
    blocks.push(<Text key={`paragraph-${blocks.length}`} style={local.paragraph}><InlineText text={paragraph.join(' ')} /></Text>);
    paragraph = [];
  }

  for (const line of lines) {
    const trimmed = line.trim();
    if (trimmed.startsWith('```')) {
      flushParagraph();
      if (code) {
        blocks.push(<Text key={`code-${blocks.length}`} style={local.codeBlock}>{code.join('\n')}</Text>);
        code = null;
      } else {
        code = [];
      }
      continue;
    }
    if (code) {
      code.push(line);
      continue;
    }
    if (!trimmed) {
      flushParagraph();
      continue;
    }
    const image = trimmed.match(/^!\[([^\]]*)\]\(([^)]+)\)$/);
    const heading = trimmed.match(/^(#{1,6})\s+(.+)$/);
    const list = trimmed.match(/^([-*+]|\d+\.)\s+(.+)$/);
    if (image) {
      flushParagraph();
      const source = images[image[2]];
      blocks.push(source ? <View key={`image-${blocks.length}`} style={local.figure}>
        <Image source={source} resizeMode="contain" accessibilityLabel={image[1]} style={local.image} />
        {!!image[1] && <Text style={local.caption}>{image[1]}</Text>}
      </View> : <Text key={`image-${blocks.length}`} style={local.caption}>{image[1]}</Text>);
    } else if (heading) {
      flushParagraph();
      blocks.push(<Text key={`heading-${blocks.length}`} accessibilityRole="header"
        style={heading[1].length <= 2 ? local.heading : local.subheading}><InlineText text={heading[2]} /></Text>);
    } else if (list) {
      flushParagraph();
      blocks.push(<View key={`list-${blocks.length}`} style={local.listItem}>
        <Text style={local.paragraph}>{/^\d/.test(list[1]) ? list[1] : '•'}</Text>
        <Text style={[local.paragraph, local.listText]}><InlineText text={list[2]} /></Text>
      </View>);
    } else {
      paragraph.push(trimmed);
    }
  }
  flushParagraph();
  if (code) blocks.push(<Text key="unfinished-code" style={local.codeBlock}>{code.join('\n')}</Text>);
  return <View style={local.content}>{blocks}</View>;
}

const local = StyleSheet.create({
  content: { gap: 12 },
  heading: { color: colors.text, fontSize: 23, fontWeight: '700', marginTop: 6 },
  subheading: { color: colors.text, fontSize: 18, fontWeight: '700', marginTop: 4 },
  paragraph: { color: colors.text, fontSize: 16, lineHeight: 24 },
  bold: { fontWeight: '700' },
  italic: { fontStyle: 'italic' },
  code: { fontFamily: 'monospace', backgroundColor: colors.blueLight, color: colors.blueText },
  codeBlock: { fontFamily: 'monospace', color: colors.text, backgroundColor: colors.blueLight, padding: 12, borderRadius: 10, lineHeight: 22 },
  listItem: { flexDirection: 'row', gap: 10, paddingLeft: 4 },
  listText: { flex: 1 },
  figure: { backgroundColor: colors.background, borderRadius: 12, padding: 10, gap: 6 },
  image: { width: '100%', height: 190 },
  caption: { color: colors.muted, fontSize: 13, lineHeight: 18, textAlign: 'center' },
});
