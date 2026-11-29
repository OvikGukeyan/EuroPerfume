import type { Category } from "./jewelry-preview";
import type { JewelryDepartment } from "./jewelry-departments";

export const jewelryResultsAnchor = "jewelry-results";

type Selection = {category:Category;section?:never} | {section:JewelryDepartment;category?:never};
export const jewelryResultsHref = (query?:Selection) => ({pathname:"/jewelry",query,hash:jewelryResultsAnchor});
