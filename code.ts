// Helper to convert 0-255 RGB to 0-1 range required by Figma
function rgb(r: number, g: number, b: number): RGB {
  return { r: r / 255, g: g / 255, b: b / 255 };
}

interface ThemeColors {
  headerBg: RGB;
  headerTextColor: RGB;
  rowBgEven: RGB;
  rowBgOdd: RGB;
  rowTextColor: RGB;
  borderColor: RGB;
  linkTextColor: RGB;
}

// Get Theme Colors based on name
function getThemeColors(themeName: string): ThemeColors {
  switch (themeName) {
    case 'notion':
      return {
        headerBg: rgb(243, 244, 246),
        headerTextColor: rgb(55, 65, 81),
        rowBgEven: rgb(255, 255, 255),
        rowBgOdd: rgb(249, 250, 251),
        rowTextColor: rgb(55, 65, 81),
        borderColor: rgb(233, 233, 233),
        linkTextColor: rgb(37, 99, 235),
      };
    case 'linear':
      return {
        headerBg: rgb(26, 26, 26),
        headerTextColor: rgb(243, 244, 246),
        rowBgEven: rgb(18, 18, 20),
        rowBgOdd: rgb(26, 26, 26),
        rowTextColor: rgb(209, 213, 219),
        borderColor: rgb(46, 46, 46),
        linkTextColor: rgb(99, 102, 241),
      };
    case 'material':
      return {
        headerBg: rgb(245, 245, 245),
        headerTextColor: rgb(33, 33, 33),
        rowBgEven: rgb(255, 255, 255),
        rowBgOdd: rgb(250, 250, 250),
        rowTextColor: rgb(66, 66, 66),
        borderColor: rgb(224, 224, 224),
        linkTextColor: rgb(25, 118, 210),
      };
    case 'stripe':
      return {
        headerBg: rgb(248, 249, 250),
        headerTextColor: rgb(108, 117, 125),
        rowBgEven: rgb(255, 255, 255),
        rowBgOdd: rgb(248, 249, 250),
        rowTextColor: rgb(44, 44, 44),
        borderColor: rgb(227, 232, 238),
        linkTextColor: rgb(10, 112, 222),
      };
    case 'minimal':
    default:
      return {
        headerBg: rgb(249, 250, 251),
        headerTextColor: rgb(17, 24, 39),
        rowBgEven: rgb(255, 255, 255),
        rowBgOdd: rgb(249, 250, 251),
        rowTextColor: rgb(55, 65, 81),
        borderColor: rgb(229, 231, 235),
        linkTextColor: rgb(79, 70, 229),
      };
  }
}

// Get Badge Background and Text color for Status column
function getStatusColors(value: string) {
  const val = value.toLowerCase().trim();
  if (['active', 'done', 'success', 'completed', 'yes', 'approved', 'paid', 'ready'].includes(val)) {
    return {
      bg: rgb(209, 250, 229),   // light green
      text: rgb(6, 95, 70)      // dark green
    };
  } else if (['pending', 'progress', 'in progress', 'todo', 'warning', 'waiting', 'hold'].includes(val)) {
    return {
      bg: rgb(254, 243, 199),   // light yellow
      text: rgb(146, 64, 14)    // dark orange
    };
  } else if (['failed', 'error', 'rejected', 'no', 'inactive', 'cancelled', 'overdue'].includes(val)) {
    return {
      bg: rgb(254, 226, 226),   // light red
      text: rgb(153, 27, 27)    // dark red
    };
  } else {
    return {
      bg: rgb(243, 244, 246),   // light grey
      text: rgb(55, 65, 81)     // dark grey
    };
  }
}

// Helper to safely apply strokes to frame
function applyBorders(cell: FrameNode | ComponentNode | InstanceNode, strokeColor: RGB, top: number, bottom: number, left: number, right: number) {
  cell.strokes = [{ type: 'SOLID', color: strokeColor }];
  cell.strokeTopWeight = top;
  cell.strokeBottomWeight = bottom;
  cell.strokeLeftWeight = left;
  cell.strokeRightWeight = right;
}

// Shows the HTML UI
figma.showUI(__html__, { width: 450, height: 600 });

// Handle messages from the UI
figma.ui.onmessage = async (msg) => {
  if (msg.type === 'cancel') {
    figma.closePlugin();
    return;
  }

  if (msg.type === 'generate-table') {
    const { headers, data, columnTypes, options } = msg;
    const theme = getThemeColors(options.theme);

    // 1. Load Fonts
    try {
      await Promise.all([
        figma.loadFontAsync({ family: "Inter", style: "Regular" }),
        figma.loadFontAsync({ family: "Inter", style: "Medium" }),
        figma.loadFontAsync({ family: "Inter", style: "SemiBold" }),
        figma.loadFontAsync({ family: "Inter", style: "Bold" })
      ]);
    } catch (e) {
      console.warn("Failed to load Inter fonts, falling back to default", e);
    }

    // 2. Create the Table Components Frame (reusable source sheet)
    const componentsFrame = figma.createFrame();
    componentsFrame.name = "Table Components (Source)";
    componentsFrame.layoutMode = "VERTICAL";
    componentsFrame.primaryAxisSizingMode = "AUTO";
    componentsFrame.counterAxisSizingMode = "AUTO";
    componentsFrame.itemSpacing = 16;
    componentsFrame.paddingLeft = 24;
    componentsFrame.paddingRight = 24;
    componentsFrame.paddingTop = 24;
    componentsFrame.paddingBottom = 24;
    componentsFrame.fills = [{ type: 'SOLID', color: theme.rowBgEven }];
    componentsFrame.strokes = [{ type: 'SOLID', color: theme.borderColor }];
    componentsFrame.cornerRadius = 8;

    const compTitle = figma.createText();
    compTitle.fontName = { family: "Inter", style: "Bold" };
    compTitle.fontSize = 14;
    compTitle.characters = "Reusable Table Components";
    compTitle.fills = [{ type: 'SOLID', color: theme.headerTextColor }];
    componentsFrame.appendChild(compTitle);

    // Helper to setup standard Auto Layout cells
    const initCellFrame = (cell: FrameNode | ComponentNode, isHeader = false) => {
      cell.layoutMode = "HORIZONTAL";
      cell.primaryAxisSizingMode = "FIXED"; // Overridden in instance to STRETCH/FIXED
      cell.counterAxisSizingMode = "FIXED"; // Fixed rowHeight
      cell.layoutAlign = "STRETCH";
      cell.paddingLeft = options.paddingX;
      cell.paddingRight = options.paddingX;
      cell.paddingTop = options.paddingY;
      cell.paddingBottom = options.paddingY;
      cell.counterAxisAlignItems = "CENTER";
      cell.resize(150, options.rowHeight);
      cell.fills = [{ type: 'SOLID', color: isHeader ? theme.headerBg : theme.rowBgEven }];
    };

    // Component: Header Cell
    const headerCellComp = figma.createComponent();
    headerCellComp.name = "Table/Header Cell";
    initCellFrame(headerCellComp, true);
    
    const headerText = figma.createText();
    headerText.name = "Header Text";
    headerText.fontName = { family: "Inter", style: "Bold" };
    headerText.fontSize = options.theme === "stripe" ? 11 : 12;
    headerText.characters = "Header";
    headerText.fills = [{ type: 'SOLID', color: theme.headerTextColor }];
    headerText.layoutGrow = 1;
    headerText.layoutAlign = "STRETCH";
    headerCellComp.appendChild(headerText);
    componentsFrame.appendChild(headerCellComp);

    // Component: Text Cell
    const textCellComp = figma.createComponent();
    textCellComp.name = "Table/Cell/Text";
    initCellFrame(textCellComp);
    
    const textCellVal = figma.createText();
    textCellVal.name = "Cell Text";
    textCellVal.fontName = { family: "Inter", style: "Regular" };
    textCellVal.fontSize = 12;
    textCellVal.characters = "Text value";
    textCellVal.fills = [{ type: 'SOLID', color: theme.rowTextColor }];
    textCellVal.layoutGrow = 1;
    textCellVal.layoutAlign = "STRETCH";
    textCellComp.appendChild(textCellVal);
    componentsFrame.appendChild(textCellComp);

    // Component: Number Cell
    const numberCellComp = figma.createComponent();
    numberCellComp.name = "Table/Cell/Number";
    initCellFrame(numberCellComp);
    numberCellComp.primaryAxisAlignItems = "MAX";
    
    const numberCellVal = figma.createText();
    numberCellVal.name = "Cell Text";
    numberCellVal.fontName = { family: "Inter", style: "Regular" };
    numberCellVal.fontSize = 12;
    numberCellVal.characters = "1,234.56";
    numberCellVal.fills = [{ type: 'SOLID', color: theme.rowTextColor }];
    numberCellVal.textAlignHorizontal = "RIGHT";
    numberCellVal.layoutGrow = 1;
    numberCellVal.layoutAlign = "STRETCH";
    numberCellComp.appendChild(numberCellVal);
    componentsFrame.appendChild(numberCellComp);

    // Component: URL Cell
    const urlCellComp = figma.createComponent();
    urlCellComp.name = "Table/Cell/URL";
    initCellFrame(urlCellComp);
    
    const urlCellVal = figma.createText();
    urlCellVal.name = "Cell Text";
    urlCellVal.fontName = { family: "Inter", style: "Regular" };
    urlCellVal.fontSize = 12;
    urlCellVal.characters = "https://example.com";
    urlCellVal.fills = [{ type: 'SOLID', color: theme.linkTextColor }];
    urlCellVal.textDecoration = "UNDERLINE";
    urlCellVal.layoutGrow = 1;
    urlCellVal.layoutAlign = "STRETCH";
    urlCellComp.appendChild(urlCellVal);
    componentsFrame.appendChild(urlCellComp);

    // Component: Email Cell
    const emailCellComp = figma.createComponent();
    emailCellComp.name = "Table/Cell/Email";
    initCellFrame(emailCellComp);
    
    const emailCellVal = figma.createText();
    emailCellVal.name = "Cell Text";
    emailCellVal.fontName = { family: "Inter", style: "Regular" };
    emailCellVal.fontSize = 12;
    emailCellVal.characters = "email@example.com";
    emailCellVal.fills = [{ type: 'SOLID', color: theme.linkTextColor }];
    emailCellVal.layoutGrow = 1;
    emailCellVal.layoutAlign = "STRETCH";
    emailCellComp.appendChild(emailCellVal);
    componentsFrame.appendChild(emailCellComp);

    // Component: Date Cell
    const dateCellComp = figma.createComponent();
    dateCellComp.name = "Table/Cell/Date";
    initCellFrame(dateCellComp);
    
    const dateCellVal = figma.createText();
    dateCellVal.name = "Cell Text";
    dateCellVal.fontName = { family: "Inter", style: "Regular" };
    dateCellVal.fontSize = 12;
    dateCellVal.characters = "2026-07-05";
    dateCellVal.fills = [{ type: 'SOLID', color: theme.rowTextColor }];
    dateCellVal.layoutGrow = 1;
    dateCellVal.layoutAlign = "STRETCH";
    dateCellComp.appendChild(dateCellVal);
    componentsFrame.appendChild(dateCellComp);

    // Component: Status Cell
    const statusCellComp = figma.createComponent();
    statusCellComp.name = "Table/Cell/Status";
    initCellFrame(statusCellComp);
    
    const badgeFrame = figma.createFrame();
    badgeFrame.name = "Badge Frame";
    badgeFrame.layoutMode = "HORIZONTAL";
    badgeFrame.primaryAxisSizingMode = "AUTO";
    badgeFrame.counterAxisSizingMode = "AUTO";
    badgeFrame.paddingLeft = 8;
    badgeFrame.paddingRight = 8;
    badgeFrame.paddingTop = 3;
    badgeFrame.paddingBottom = 3;
    badgeFrame.cornerRadius = 100;
    badgeFrame.fills = [{ type: 'SOLID', color: rgb(243, 244, 246) }];
    
    const badgeText = figma.createText();
    badgeText.name = "Badge Text";
    badgeText.fontName = { family: "Inter", style: "Medium" };
    badgeText.fontSize = 11;
    badgeText.characters = "Status";
    badgeText.fills = [{ type: 'SOLID', color: rgb(55, 65, 81) }];
    
    badgeFrame.appendChild(badgeText);
    statusCellComp.appendChild(badgeFrame);
    componentsFrame.appendChild(statusCellComp);

    // Add source components frame to page
    figma.currentPage.appendChild(componentsFrame);

    // 3. Create the Main Table Frame
    const tableFrame = figma.createFrame();
    tableFrame.name = "Generated Table";
    tableFrame.layoutMode = "HORIZONTAL";
    tableFrame.primaryAxisSizingMode = "AUTO";
    tableFrame.counterAxisSizingMode = "AUTO";
    tableFrame.itemSpacing = 0;
    tableFrame.cornerRadius = options.borderRadius;
    tableFrame.clipsContent = true;

    // Apply outer borders
    if (options.borderOuter) {
      tableFrame.strokes = [{ type: 'SOLID', color: theme.borderColor }];
      tableFrame.strokeWeight = 1;
    } else {
      tableFrame.strokes = [];
    }

    const numCols = headers.length;
    const numRows = data.length;

    // Create Table Column-by-Column
    for (let colIdx = 0; colIdx < numCols; colIdx++) {
      const colHeader = headers[colIdx];
      const colType = columnTypes[colIdx];

      // Get values for this column to estimate width
      const colValues = data.map((row: string[]) => row[colIdx] || '');
      
      // Calculate max text length to set perfect initial column width (hugging content)
      const maxCharLen = Math.max(colHeader.length, ...colValues.map((v: string) => v.length));
      let estimatedWidth = Math.max(100, Math.min(350, maxCharLen * 8.5 + options.paddingX * 2 + 12));
      if (colType === 'status') {
        estimatedWidth = Math.max(120, estimatedWidth);
      }

      // Column Frame (Sized initially to the hug-width, keeping FIXED so it can be resized by users)
      const columnFrame = figma.createFrame();
      columnFrame.name = `${colHeader} Column`;
      columnFrame.layoutMode = "VERTICAL";
      columnFrame.primaryAxisSizingMode = "AUTO";
      columnFrame.counterAxisSizingMode = "FIXED";
      columnFrame.itemSpacing = 0;
      columnFrame.resize(estimatedWidth, 100);
      columnFrame.fills = []; // Transparent column

      // A. Create Header Cell Instance
      const headerInstance = headerCellComp.createInstance();
      
      // Explicitly resize the instance to match column width and set alignment to STRETCH
      headerInstance.layoutAlign = "STRETCH";
      headerInstance.primaryAxisSizingMode = "FIXED";
      headerInstance.resize(estimatedWidth, options.rowHeight);

      const headerTextNode = headerInstance.findOne(node => node.name === "Header Text") as TextNode;
      if (headerTextNode) {
        headerTextNode.characters = options.theme === "stripe" ? colHeader.toUpperCase() : colHeader;
      }
      
      if (options.headerFill) {
        headerInstance.fills = [{ type: 'SOLID', color: theme.headerBg }];
      } else {
        headerInstance.fills = [{ type: 'SOLID', color: theme.rowBgEven }];
      }

      // Border Logic for Header Cell
      const hBorderBottom = options.borderHoriz ? 1 : 0;
      const hBorderRight = (options.borderVert && colIdx < numCols - 1) ? 1 : 0;
      applyBorders(headerInstance, theme.borderColor, 0, hBorderBottom, 0, hBorderRight);

      columnFrame.appendChild(headerInstance);

      // B. Create Data Cell Instances for this column
      for (let rowIdx = 0; rowIdx < numRows; rowIdx++) {
        const val = colValues[rowIdx];
        let instance: InstanceNode;

        // Choose component based on type
        switch (colType) {
          case 'number':
          case 'currency':
            instance = numberCellComp.createInstance();
            break;
          case 'url':
            instance = urlCellComp.createInstance();
            break;
          case 'email':
            instance = emailCellComp.createInstance();
            break;
          case 'date':
            instance = dateCellComp.createInstance();
            break;
          case 'status':
            instance = statusCellComp.createInstance();
            break;
          case 'text':
          default:
            instance = textCellComp.createInstance();
            break;
        }

        // Explicitly resize the instance to match column width and set alignment to STRETCH
        instance.layoutAlign = "STRETCH";
        instance.primaryAxisSizingMode = "FIXED";
        instance.resize(estimatedWidth, options.rowHeight);

        // Apply alternate background colors (zebra striping)
        const isZebraRow = options.zebra && (rowIdx % 2 === 1);
        const bgFill = isZebraRow ? theme.rowBgOdd : theme.rowBgEven;
        instance.fills = [{ type: 'SOLID', color: bgFill }];

        // Overwrite cell content
        if (colType === 'status') {
          const badgeFr = instance.findOne(node => node.name === "Badge Frame") as FrameNode;
          const badgeTx = instance.findOne(node => node.name === "Badge Text") as TextNode;
          if (badgeTx && badgeFr) {
            badgeTx.characters = val || "—";
            if (val) {
              const statusColors = getStatusColors(val);
              badgeFr.fills = [{ type: 'SOLID', color: statusColors.bg }];
              badgeTx.fills = [{ type: 'SOLID', color: statusColors.text }];
            } else {
              badgeFr.fills = [{ type: 'SOLID', color: rgb(243, 244, 246) }];
              badgeTx.fills = [{ type: 'SOLID', color: rgb(156, 163, 175) }];
            }
          }
        } else {
          const cellTextNode = instance.findOne(node => node.name === "Cell Text") as TextNode;
          if (cellTextNode) {
            cellTextNode.characters = val || "—";
          }
        }

        // Border Logic for Data Cell
        const isLastRow = (rowIdx === numRows - 1);
        const dBorderBottom = (options.borderHoriz && !isLastRow) ? 1 : 0;
        const dBorderRight = (options.borderVert && colIdx < numCols - 1) ? 1 : 0;
        applyBorders(instance, theme.borderColor, 0, dBorderBottom, 0, dBorderRight);

        columnFrame.appendChild(instance);
      }

      tableFrame.appendChild(columnFrame);
    }

    // Add table to the page
    figma.currentPage.appendChild(tableFrame);

    // Position source components above the table
    componentsFrame.x = 0;
    componentsFrame.y = -componentsFrame.height - 80;

    tableFrame.x = 0;
    tableFrame.y = 0;

    // Focus on table
    figma.currentPage.selection = [tableFrame];
    figma.viewport.scrollAndZoomIntoView([tableFrame]);

    figma.closePlugin("Table generated successfully!");
  }
};
