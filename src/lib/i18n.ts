import { useUI } from './store';

export const LANGS = ['EN', 'FR', 'RU', 'ZH'];

// [en, fr, ru, zh]
const rows: string[][] = [
  ['Sewing pattern', 'Patron de couture', 'Выкройка', '裁剪纸样'],
  ['Split', 'Divisé', 'Разделить', '分屏'],
  ['3D', '3D', '3D', '3D'],
  ['3D Preview', 'Aperçu 3D', '3D-просмотр', '3D 预览'],
  ['Outside', 'Extérieur', 'Снаружи', '外侧'],
  ['Inside', 'Intérieur', 'Изнутри', '内侧'],
  ['pieces', 'pièces', 'деталей', '片'],
  ['Front', 'Face', 'Перед', '正面'],
  ['Back', 'Dos', 'Спина', '背面'],
  ['Side', 'Côté', 'Бок', '侧面'],
  ['3D snapshot', 'Capture 3D', '3D-снимок', '3D 快照'],
  ['Export', 'Exporter', 'Экспорт', '导出'],
  ['Log in', 'Connexion', 'Войти', '登录'],
  ['Log out', 'Déconnexion', 'Выйти', '退出'],
  ['Design', 'Design', 'Дизайн', '设计'],
  ['Scene', 'Scène', 'Сцена', '场景'],
  ['Artwork', 'Illustration', 'Графика', '图稿'],
  ['Image', 'Image', 'Изображение', '图片'],
  ['Text', 'Texte', 'Текст', '文字'],
  ['Layers', 'Calques', 'Слои', '图层'],
  ['Fabric', 'Tissu', 'Ткань', '面料'],
  ['Colour', 'Couleur', 'Цвет', '颜色'],
  ['Solid', 'Uni', 'Однотонный', '纯色'],
  ['Gradient', 'Dégradé', 'Градиент', '渐变'],
  ['Wash', 'Délavage', 'Варка', '水洗'],
  ['None', 'Aucun', 'Нет', '无'],
  ['Appearance', 'Apparence', 'Внешний вид', '外观'],
  ['Material', 'Matière', 'Материал', '材质'],
  ['Fold shadows (AO)', 'Ombres de plis (AO)', 'Тени складок (AO)', '褶皱阴影 (AO)'],
  ['Fabric wrinkles', 'Plis du tissu', 'Складки ткани', '面料褶皱'],
  ['Wrinkles', 'Plis', 'Складки', '褶皱'],
  ['Texture', 'Texture', 'Текстура', '纹理'],
  ['Knit size', 'Taille du tricot', 'Размер вязки', '针织尺寸'],
  ['Brightness', 'Luminosité', 'Яркость', '亮度'],
  ['Contrast', 'Contraste', 'Контраст', '对比度'],
  ['Key light', 'Lumière principale', 'Основной свет', '主光源'],
  ['Default settings', 'Réglages par défaut', 'Настройки по умолчанию', '默认设置'],
  ['Reset to saved defaults', 'Rétablir les valeurs enregistrées', 'Сбросить к сохранённым', '恢复已保存默认值'],
  ['Save as default', 'Enregistrer par défaut', 'Сохранить по умолчанию', '保存为默认'],
  ['Restore factory settings', 'Réglages d\u2019usine', 'Заводские настройки', '恢复出厂设置'],
  ['Backdrop', 'Arrière-plan', 'Фон', '背景'],
  ['Studio HDRI', 'HDRI studio', 'Студийный HDRI', '影棚 HDRI'],
  ['HDRI intensity', 'Intensité HDRI', 'Яркость HDRI', 'HDRI 强度'],
  ['HDRI rotation', 'Rotation HDRI', 'Поворот HDRI', 'HDRI 旋转'],
  ['Studio backdrop', 'Fond studio', 'Студийный фон', '影棚背景'],
  ['Shadow on the backdrop', 'Ombre sur le fond', 'Тень на фоне', '背景投影'],
  ['Backdrop light', 'Lumière du fond', 'Свет на фоне', '背景光影'],
  ['Invert light', 'Inverser la lumière', 'Инвертировать свет', '反转光影'],
  ['Backdrop brightness', 'Luminosité du fond', 'Яркость фона', '背景亮度'],
  ['Backdrop contrast', 'Contraste du fond', 'Контраст фона', '背景对比度'],
  ['Hanger', 'Cintre', 'Вешалка', '衣架'],
  ['Show hanger', 'Afficher le cintre', 'Показать вешалку', '显示衣架'],
  ['Details', 'Détails', 'Детали', '细节'],
  ['Neck label', 'Étiquette de col', 'Ярлык на вороте', '领标'],
  ['Label shape', 'Forme d\u2019étiquette', 'Тип ярлыка', '标签样式'],
  ['Auto-rotate 3D', 'Rotation auto 3D', 'Автовращение 3D', '3D 自动旋转'],
  ['Pattern markings', 'Marquages du patron', 'Разметка выкройки', '纸样标记'],
  ['Reset view', 'Réinitialiser la vue', 'Сбросить вид', '重置视图'],
  ['Live preview', 'Aperçu en direct', 'Живой просмотр', '实时预览'],
  ['Fit', 'Ajuster', 'Вписать', '适应'],
  ['Properties', 'Propriétés', 'Свойства', '属性'],
  ['New project', 'Nouveau projet', 'Новый проект', '新建项目'],
  ['Open project', 'Ouvrir un projet', 'Открыть проект', '打开项目'],
  ['Save project', 'Enregistrer le projet', 'Сохранить проект', '保存项目'],
  ['Help', 'Aide', 'Справка', '帮助'],
  ['Undo', 'Annuler', 'Отменить', '撤销'],
  ['Redo', 'Rétablir', 'Повторить', '重做'],
  ['Select', 'Sélection', 'Выбор', '选择'],
  ['Pan', 'Main', 'Рука', '平移'],
  ['Shape', 'Forme', 'Фигура', '形状'],
];

const dict: Record<string, Record<string, string>> = { FR: {}, RU: {}, ZH: {} };
for (const r of rows) { dict.FR[r[0]] = r[1]; dict.RU[r[0]] = r[2]; dict.ZH[r[0]] = r[3]; }

export function tr(lang: string, s: string) {
  return dict[lang]?.[s] ?? s;
}
export function useT() {
  const lang = useUI().lang;
  return (s: string) => tr(lang, s);
}
