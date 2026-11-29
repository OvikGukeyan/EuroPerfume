import { HomePriceNote } from "./home-price-note";
import { ProductsSelectionList } from "./products-selection-list";
import type { SelectedProductDTO } from "../../server-lib/get-popular-products";
import { cn } from "../../lib/utils";


type Props = {
  title: string;
  getFunction: () => Promise<SelectedProductDTO[]>;
  className?: string;
};
export async function ProductsSelection({
  className,
  title,
  getFunction,
}: Props) {
  const products = await getFunction();
  
  return (
    <>
      {products.length > 0 && (
        
        <section className={cn("home-section flex flex-col items-center", className)}>
          <div className="home-section-heading w-full"><div>
            <p className="home-eyebrow">EURO PERFUME</p>
            <h2>{title}</h2>
          </div></div>

          <HomePriceNote />
          <ProductsSelectionList products={products}/>
        </section>
      )}
    </>
  );
}
