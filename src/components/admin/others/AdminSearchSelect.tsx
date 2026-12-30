import { ClientsDataInterface, FilterSelector, PageSelector } from "@/types";
import { Dispatch } from "react";
import Select from "react-select";
import { describeRules, isPaidOff, overdueInstallments } from "@/utils/contract";

interface SelectClientProps {
  options: ClientsDataInterface[] | null;
  page: PageSelector;
  placeholder?: string;
  setSelectedClient: (selection: ClientsDataInterface | null) => void;
  state: FilterSelector | null;
  special?: boolean;
  stage: FilterSelector | null;
  setSelectRef?: Dispatch<any>;
}

export default function AdminSearchSelect(props: SelectClientProps) {
  // PAID OFF AND DELETED FILTER - Shows only when option is selected
  const options = props.options?.filter((option) => {
    const isDisabled = !option.status;

    const paidOff = isPaidOff(option);

    if (props.state === FilterSelector.Disabled) {
      return isDisabled;
    }

    if (props.state === FilterSelector.PaidOff) {
      return paidOff;
    }
    return option.status && !paidOff;
  });

  const customSearchFilter = (option: ClientsDataInterface, searchItem: string) => {
    if (
      option.name
        .toLocaleLowerCase()
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .indexOf(
          searchItem
            .toLocaleLowerCase()
            .normalize("NFD")
            .replace(/[\u0300-\u036f]/g, "")
        ) >= 0 ||
      option.lote.replace(/ - /, " ").toLocaleLowerCase().indexOf(searchItem.replace(/ - /, " ").toLocaleLowerCase()) >=
        0
    ) {
      return true;
    } else {
      return false;
    }
  };

  return (
    <Select
      ref={(ref) => {
        props.setSelectRef ? props.setSelectRef(ref) : null;
      }}
      //CUSTOM OPTIONS
      placeholder={props.placeholder}
      onChange={(option: ClientsDataInterface | null) => props.setSelectedClient(option)}
      getOptionLabel={(option) => option.name}
      getOptionValue={(option) => option.contractNumber}
      filterOption={(e, input) => customSearchFilter(e.data, input)}
      //CUSTOM STYLES
      className={"w-[380px] response:w-[500px] select-none z-10"}
      styles={{
        control: (controlStyles, state) => ({
          ...controlStyles,
          color: "black",
          textAlign: "center",
          display: "flex",
          ":hover": {
            scale: window.innerWidth <= 1080 ? "105%" : "110%",
          },
          scale: window.innerWidth <= 1080 ? (state.isFocused ? "105%" : "100%") : state.isFocused ? "110%" : "100%",
        }),
        option: (optionStyles) => ({
          ...optionStyles,
          color: "black",
          textAlign: "center",
        }),
        placeholder: (placeholderStyles) => {
          return {
            ...placeholderStyles,
            color: "#00000",
            marginLeft: window.innerWidth <= 1080 ? 0 : 2,
            marginRight: window.innerWidth <= 1080 ? 0 : 2,
            fontSize: window.innerWidth <= 1080 ? 16 : 18,
          };
        },
      }}
      //DATA OPTIONS FILTERS
      options={options
        ?.filter((option) => {
          if (props.page === PageSelector.AdminReadjustClient) {
            return (option.standard || describeRules(option.rules).length > 0) && !isPaidOff(option);
          } else {
            return option;
          }
        })
        .filter((option) => {
          return (
            // STAGE FILTER
            (!props.stage || option.phase === props.stage) &&
            // SPECIAL FILTER
            (!props.special || option.standard === false) &&
            // REGULAR FILTER
            (props.state !== FilterSelector.Regular || !overdueInstallments(option)) &&
            // EXPIRED FILTER
            (props.state !== FilterSelector.Expired || overdueInstallments(option) > 0)
          );
        })}
    />
  );
}
